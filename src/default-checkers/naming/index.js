/**
 * @file
 * @source ./src/default-checkers/naming/index.js
 * @description File checker that enforces identifier naming conventions
 */

/**
 * @typedef {InstanceType<typeof Target.File>} FileTarget
 * @typedef {InstanceType<typeof StyleChecker.Message>} AnyMessage
 */

const Target = require("#src/target/index.js");
const StyleChecker = require("#src/style-checker/index.js");

const CASES = {
	camel: /^[$]?_?[a-z][a-z0-9]*(?:[A-Z][a-z0-9]*)*$/,
	snake: /^[$]?_?[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/,
	upper: /^_?[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*$/,
	pascal: /^[A-Z][A-Za-z0-9]*$/
};

const FUNCTIONS = new Set(["FunctionDeclaration", "FunctionExpression", "ArrowFunctionExpression"]);

/** anything that leaves module scope behind, also the boundary the factory scan won’t cross */
const FUNCTIONISH = new Set(["FunctionDeclaration", "FunctionExpression", "ArrowFunctionExpression", "ClassBody", "StaticBlock"]);

const Naming = class extends StyleChecker
{
	constructor()
	{
		super("naming");
	}

	/**
	 * module scope allows UPPER_SNAKE and PascalCase, local scope only the chosen style
	 * plus PascalCase when the value is a class, a require or a factory returning new
	 * @param {FileTarget} target
	 * @param {import("../../style-checker/index.js").StyleContext} ctx
	 * @returns {string[]|AnyMessage}
	 */
	check(target, ctx)
	{
		const args = target.args ?? [];
		const style = args[0];

		if(style !== "camel" && style !== "snake")
		{
			return new StyleChecker.Message.Error(`checker “naming” needs the arg “camel” or “snake”, got “${style ?? "(none)"}”`);
		}

		/* a name can only be policed when the author owns it, contracts of foreign modules opt in per domain */
		/**@type {Record<string, boolean>}*/
		const domains = { vars: true, funcs: true, classes: true, methods: true, params: true, literals: false, members: false };

		for(const token of args.slice(1))
		{
			const off = token.startsWith("-");
			const domain = off ? token.slice(1) : token;

			if(!Object.prototype.hasOwnProperty.call(domains, domain))
			{
				return new StyleChecker.Message.Error(`checker “naming” doesn’t know the domain “${domain}”`);
			}
			domains[domain] = !off;
		}

		const styleRe = CASES[style];
		const label = style === "camel" ? "camelCase" : "snake_case";

		/**@type {string[]}*/
		const violations = [];
		const push = (/**@type {string}*/ name, /**@type {Record<string, any>}*/ node, /**@type {string}*/ why) => violations.push(`line ${ctx.lineOf(node.start)}: “${name}” ${why}`);

		const isModuleScope = (/**@type {Record<string, any>[]}*/ parents) => !parents.some(p => FUNCTIONISH.has(p.type));

		const checkVariable = (/**@type {Record<string, any>}*/ idNode, /**@type {Record<string, any>|null}*/ init, /**@type {Record<string, any>[]}*/ parents) =>
		{
			const name = idNode.name;
			if(styleRe.test(name))
			{
				return;
			}
			if(isModuleScope(parents) && (CASES.upper.test(name) || CASES.pascal.test(name)))
			{
				return;
			}
			if(CASES.pascal.test(name) && init !== null && this.#isPascalInit(init))
			{
				return;
			}
			if(CASES.upper.test(name))
			{
				push(name, idNode, "is UPPER_SNAKE, only allowed at module scope");
			}
			else if(CASES.pascal.test(name))
			{
				push(name, idNode, "is PascalCase, reserved for classes, factories and requires");
			}
			else
			{
				push(name, idNode, `isn’t ${label}`);
			}
		};

		const checkParam = (/**@type {Record<string, any>}*/ idNode) =>
		{
			if(!styleRe.test(idNode.name))
			{
				push(idNode.name, idNode, `isn’t ${label}`);
			}
		};

		const checkProperty = (/**@type {string}*/ name, /**@type {Record<string, any>}*/ node, /**@type {boolean}*/ asMember) =>
		{
			if(styleRe.test(name))
			{
				return;
			}
			/* members are contracts of whoever owns the object, Pascal and UPPER read as class/namespace there */
			if(asMember && (CASES.pascal.test(name) || CASES.upper.test(name)))
			{
				return;
			}
			push(name, node, `isn’t ${label}`);
		};

		ctx.walk((node, parents) =>
		{
			switch(node.type)
			{
				case "VariableDeclaration":
					if(!domains.vars)
					{
						break;
					}
					for(const declarator of node.declarations)
					{
						this.#eachBinding(declarator.id, declarator.init, (id, value) => checkVariable(id, value, parents));
					}
					break;

				case "FunctionDeclaration":
					if(node.id && domains.funcs && !styleRe.test(node.id.name))
					{
						if(CASES.pascal.test(node.id.name) && !this.#isFactory(node))
						{
							push(node.id.name, node.id, "is PascalCase but never returns a new instance");
						}
						else if(!CASES.pascal.test(node.id.name))
						{
							push(node.id.name, node.id, `isn’t ${label}`);
						}
					}
					if(domains.params)
					{
						node.params.forEach((/**@type {Record<string, any>}*/ param) => this.#eachBinding(param, null, checkParam));
					}
					break;

				case "FunctionExpression":
				case "ArrowFunctionExpression":
					if(!domains.params)
					{
						break;
					}
					node.params.forEach((/**@type {Record<string, any>}*/ param) => this.#eachBinding(param, null, checkParam));
					break;

				case "ClassDeclaration":
				case "ClassExpression":
					if(!domains.classes)
					{
						break;
					}
					if(node.id && !CASES.pascal.test(node.id.name))
					{
						push(node.id.name, node.id, "isn’t PascalCase, classes must be");
					}
					break;

				case "Property":
					if(node.computed || node.key.type !== "Identifier")
					{
						break;
					}
					const isMethodish = node.method === true || node.value?.type === "FunctionExpression" || node.value?.type === "ArrowFunctionExpression";
					if((isMethodish && domains.methods) || (!isMethodish && domains.literals))
					{
						checkProperty(node.key.name, node.key, false);
					}
					break;

				case "MemberExpression":
					if(!domains.members || node.computed || node.property.type !== "Identifier")
					{
						break;
					}
					checkProperty(node.property.name, node.property, true);
					break;

				case "MethodDefinition":
					if(!domains.methods || node.computed || node.key.type === "Literal" || node.key.name === "constructor")
					{
						break;
					}
					if(node.key.type === "PrivateIdentifier")
					{
						checkParam(node.key);
						break;
					}
					checkProperty(node.key.name, node.key, false);
					break;

				case "PropertyDefinition":
					if(!domains.methods || node.computed || node.key.type === "Literal")
					{
						break;
					}
					if(node.key.type === "PrivateIdentifier")
					{
						checkParam(node.key);
						break;
					}
					if(node.static)
					{
						break;
					}
					checkProperty(node.key.name, node.key, false);
					break;

				case "CatchClause":
					if(node.param && domains.params)
					{
						this.#eachBinding(node.param, null, checkParam);
					}
					break;

				case "ImportDeclaration":
					/* imported names mirror whatever the foreign module exported, only checked with members */
					if(!domains.members)
					{
						break;
					}
					for(const spec of node.specifiers)
					{
						const local = spec.local;
						if(!styleRe.test(local.name) && !CASES.pascal.test(local.name) && !CASES.upper.test(local.name))
						{
							push(local.name, local, `isn’t ${label}, PascalCase or UPPER_SNAKE`);
						}
					}
					break;
			}
		});

		return violations;
	}

	/**
	 * @param {Record<string, any>} init
	 * @returns {boolean}
	 */
	#isPascalInit(init)
	{
		if(init.type === "ClassExpression")
		{
			return true;
		}
		if(init.type === "CallExpression" && init.callee.type === "Identifier" && init.callee.name === "require")
		{
			return true;
		}
		return FUNCTIONS.has(init.type) && this.#isFactory(init);
	}

	/**
	 * a factory is a function handing out fresh instances, arrow expression bodies included
	 * @param {Record<string, any>} fn
	 * @returns {boolean}
	 */
	#isFactory(fn)
	{
		if(fn.body.type === "NewExpression")
		{
			return true;
		}

		/**@type {boolean}*/
		let found = false;
		const scan = (/**@type {unknown}*/ value) =>
		{
			if(found || value === null || typeof value !== "object")
			{
				return;
			}
			if(Array.isArray(value))
			{
				value.forEach(scan);
				return;
			}
			const node = /**@type {Record<string, any>}*/ (value);
			if(FUNCTIONISH.has(node.type))
			{
				return;
			}
			if(node.type === "ReturnStatement" && node.argument?.type === "NewExpression")
			{
				found = true;
				return;
			}
			for(const key of Object.keys(node))
			{
				if(key !== "start" && key !== "end")
				{
					scan(node[key]);
				}
			}
		};
		scan(fn.body);

		return found;
	}

	/**
	 * yields every binding identifier of a declaration or param pattern, defaults included
	 * @param {Record<string, any>|null} pattern
	 * @param {Record<string, any>|null} init
	 * @param {(idNode: Record<string, any>, init: Record<string, any>|null) => void} onBinding
	 */
	#eachBinding(pattern, init, onBinding)
	{
		if(pattern === null)
		{
			return;
		}

		switch(pattern.type)
		{
			case "Identifier":
				onBinding(pattern, init);
				break;
			case "AssignmentPattern":
				this.#eachBinding(pattern.left, pattern.right, onBinding);
				break;
			case "RestElement":
				this.#eachBinding(pattern.argument, null, onBinding);
				break;
			case "ArrayPattern":
				pattern.elements.forEach((/**@type {Record<string, any>|null}*/ element) => this.#eachBinding(element, null, onBinding));
				break;
			case "ObjectPattern":
				for(const prop of pattern.properties)
				{
					this.#eachBinding(prop.value, null, onBinding);
				}
				break;
		}
	}
};

module.exports = Naming;
