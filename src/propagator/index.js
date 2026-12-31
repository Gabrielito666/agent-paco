/**
 * @file
 * @source ./src/propagator/index.js
 * @description Matches a PacoConfig against the real filesystem, cascading checkers into a flat list of work units
 */

/**
 * @import Checker from "../checker/index.js"
 * @import { ConfigNode, PacoConfig } from "../parser/index.js"
 */

const fs = require("node:fs");
const path = require("node:path");
const Message = require("lapiz-cli/message");

const ALIAS_PREFIX = "$alias/";

/**
 * @typedef {InstanceType<typeof Message.Error>} MessageError
 */

/**
 * @typedef {{
 * 	checker: Checker,
 * 	args: string[] | null
 * }} CheckerRef
 */

/**
 * @typedef {{
 * 	type: "file" | "folder",
 * 	path: string,
 * 	checkers: CheckerRef[]
 * }} PropagatedEntry
 */

/**
 * @typedef {{
 * 	file: CheckerRef[],
 * 	folder: CheckerRef[],
 * 	omit: string[],
 * 	spread: string[] | null,
 * 	node: ConfigNode
 * }} ResolvedNode
 */

/**
 * @typedef {{
 * 	match: RegExp,
 * 	checkers: CheckerRef[]
 * }} FilePattern
 */

const Propagator = class
{
	/**@type {PacoConfig}*/
	#config;
	/**@type {string[]}*/
	#defaultSpread;
	/**@type {Map<string, Checker>}*/
	#byName;
	/**@type {Record<string, string[]>}*/
	#aliases;
	/**@type {MessageError|null}*/
	#collision = null;

	/**
	 * @param {PacoConfig} config
	 * @param {Checker[]} checkers
	 * @param {string[]} defaultSpread
	 */
	constructor(config, checkers, defaultSpread)
	{
		this.#config = config;
		this.#defaultSpread = defaultSpread;
		this.#aliases = config.alias ?? {};

		/**@type {Map<string, Checker>}*/
		this.#byName = new Map();
		for(const checker of checkers)
		{
			if(this.#byName.has(checker.name))
			{
				this.#collision = new Message.Error(`duplicate checker name “${checker.name}”, checkers can’t shadow each other`);
			}
			this.#byName.set(checker.name, checker);
		}
	}

	/**
	 * @param {string} cwd
	 * @returns {{ entries: PropagatedEntry[], missing: string[] }|MessageError}
	 */
	run(cwd)
	{
		if(this.#collision !== null)
		{
			return this.#collision;
		}

		const root = this.#resolveNode(this.#config.cwd, "“cwd”");
		if(root instanceof Message)
		{
			return root;
		}

		/**@type {PropagatedEntry[]}*/
		const entries = [];
		/**@type {string[]}*/
		const missing = [];

		const err = this.#walk(path.resolve(cwd), "", root, [], [], this.#defaultSpread, entries, missing);
		if(err)
		{
			return err;
		}

		entries.sort((a, b) => a.path.localeCompare(b.path));

		return { entries, missing };
	}

	/**
	 * @param {ConfigNode} node
	 * @param {string} where
	 * @returns {ResolvedNode|MessageError}
	 */
	#resolveNode(node, where)
	{
		/**@type {CheckerRef[]}*/
		const file = [];
		/**@type {CheckerRef[]}*/
		const folder = [];

		/**
		 * $alias/name expands to the alias contents, aliases may nest,
		 * the seen set turns a cycle into an error instead of a hang
		 * @param {string[]} names
		 * @param {Set<string>} seen
		 * @returns {{ names: string[] }|{ failure: MessageError }}
		 */
		const flatten = (names, seen) =>
		{
			/**@type {string[]}*/
			const flat = [];

			for(const name of names)
			{
				if(!name.startsWith(ALIAS_PREFIX))
				{
					flat.push(name);
					continue;
				}

				const aliasName = name.slice(ALIAS_PREFIX.length);
				const list = this.#aliases[aliasName];

				if(list === undefined)
				{
					return { failure: new Message.Error(`unknown alias “${aliasName}” referenced in ${where}`) };
				}
				if(seen.has(aliasName))
				{
					return { failure: new Message.Error(`alias “${aliasName}” references itself`) };
				}

				const inner = flatten(list, new Set([...seen, aliasName]));
				if("failure" in inner)
				{
					return inner;
				}
				flat.push(...inner.names);
			}

			return { names: flat };
		};

		const expansion = flatten(node.$checkers ?? [], new Set());
		if("failure" in expansion)
		{
			return expansion.failure;
		}

		for(const name of expansion.names)
		{
			const colon = name.indexOf(":");
			const base = colon === -1 ? name : name.slice(0, colon);

			/**@type {string[]|null}*/
			let args = null;

			if(colon !== -1)
			{
				const raw = name.slice(colon + 1);
				if(raw === "")
				{
					return new Message.Error(`Checker “${name}” of ${where} declares an empty argument list`);
				}
				args = raw.split(",");
			}

			const checker = this.#byName.get(base);
			if(checker === undefined)
			{
				return new Message.Error(`Checker “${base}” of ${where} was not imported`);
			}
			(checker.type === "file" ? file : folder).push({ checker, args });
		}

		return {
			file,
			folder,
			omit: node.$omit ?? [],
			spread: node.$spread ?? null,
			node
		};
	}

	/**
	 * @param {string} dirAbs
	 * @param {string} rel
	 * @param {ResolvedNode} resolved
	 * @param {CheckerRef[]} inherited
	 * @param {FilePattern[]} deepPatterns patterns accumulated from ancestor doublestar keys
	 * @param {string[]} spread
	 * @param {PropagatedEntry[]} entries
	 * @param {string[]} missing
	 * @returns {void|MessageError}
	 */
	#walk(dirAbs, rel, resolved, inherited, deepPatterns, spread, entries, missing)
	{
		const dirRel = rel === "" ? "./" : `./${rel}`;

		if(resolved.folder.length > 0)
		{
			entries.push({ type: "folder", path: dirRel, checkers: [...resolved.folder] });
		}

		const activeSpread = resolved.spread ?? spread;

		/**@type {CheckerRef[]}*/
		let childInherited = [...inherited, ...resolved.file];

		for(const name of resolved.omit)
		{
			if(!childInherited.some(ref => ref.checker.name === name))
			{
				return new Message.Error(`Node “${dirRel}” omits checker “${name}”, which it never inherits`);
			}
			childInherited = childInherited.filter(ref => ref.checker.name !== name);
		}

		/**@type {Map<string, ResolvedNode>}*/
		const exactNodes = new Map();
		/**@type {FilePattern[]}*/
		const localPatterns = [];
		/**@type {FilePattern[]}*/
		const inheritedDeep = [...deepPatterns];

		for(const key of Object.keys(resolved.node))
		{
			if(key.startsWith("$"))
			{
				continue;
			}
			const child = resolved.node[key];
			if(child === undefined || Array.isArray(child))
			{
				continue;
			}
			const childResolved = this.#resolveNode(child, `“${dirRel}${key}”`);
			if(childResolved instanceof Message)
			{
				return childResolved;
			}

			if(key.includes("*"))
			{
				if(childResolved.folder.length > 0)
				{
					return new Message.Error(`Folder checkers can’t be assigned to pattern “${key}”`);
				}
				const pattern = this.#toPattern(key);
				const filePattern = { match: pattern.match, checkers: childResolved.file };
				(pattern.deep ? inheritedDeep : localPatterns).push(filePattern);
				continue;
			}
			exactNodes.set(key, childResolved);
		}

		const dirents = fs.readdirSync(dirAbs, { withFileTypes: true });
		const matchedKeys = new Set();

		for(const dirent of dirents)
		{
			const entryRel = rel === "" ? dirent.name : `${rel}/${dirent.name}`;

			if(dirent.isDirectory())
			{
				const key = exactNodes.has(dirent.name) ? dirent.name : "";
				if(key !== "")
				{
					matchedKeys.add(key);
				}
				const childResolved = key === "" ? this.#emptyNode() : /**@type {ResolvedNode}*/ (exactNodes.get(key));
				const err = this.#walk(path.join(dirAbs, dirent.name), entryRel, childResolved, childInherited, inheritedDeep, activeSpread, entries, missing);
				if(err)
				{
					return err;
				}
				continue;
			}

			if(!dirent.isFile())
			{
				continue;
			}
			if(!activeSpread.includes(path.extname(dirent.name).slice(1)))
			{
				continue;
			}

			/**@type {Map<Checker, CheckerRef>}*/
			const matched = new Map();
			childInherited.forEach(ref => matched.set(ref.checker, ref));

			for(const pattern of [...localPatterns, ...inheritedDeep])
			{
				if(pattern.match.test(dirent.name))
				{
					pattern.checkers.forEach(ref => matched.set(ref.checker, ref));
				}
			}

			if(exactNodes.has(dirent.name))
			{
				matchedKeys.add(dirent.name);
				const fileNode = /**@type {ResolvedNode}*/ (exactNodes.get(dirent.name));
				if(fileNode.folder.length > 0)
				{
					return new Message.Error(`Folder checkers can’t be assigned to file “./${entryRel}”`);
				}
				fileNode.file.forEach(ref => matched.set(ref.checker, ref));
			}

			if(matched.size > 0)
			{
				entries.push({ type: "file", path: `./${entryRel}`, checkers: [...matched.values()] });
			}
		}

		for(const key of exactNodes.keys())
		{
			if(!matchedKeys.has(key))
			{
				missing.push(dirRel === "./" ? `./${key}` : `${dirRel}/${key}`);
			}
		}
	}

	/**
	 * @returns {ResolvedNode}
	 */
	#emptyNode()
	{
		return { file: [], folder: [], omit: [], spread: null, node: {} };
	}

	/**
	 * Glob keys only ever target file basenames, so “**” only matters as a depth marker
	 * @param {string} key
	 * @returns {{ deep: boolean, match: RegExp }}
	 */
	#toPattern(key)
	{
		const deep = key.startsWith("**/");
		const glob = deep ? key.slice(3) : key;
		const source = glob
			.split("*")
			.map(part => part.replace(/[.+^${}()|[\]\\]/g, "\\$&"))
			.join("[^/]*");

		return { deep, match: new RegExp(`^${source}$`) };
	}
};

module.exports = Propagator;
