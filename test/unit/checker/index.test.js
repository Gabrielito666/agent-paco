const { test } = require("node:test");
const assert = require("node:assert");
const Checker = require("#src/checker/index.js");
const FileChecker = require("#src/file-checker/index.js");

class Stub extends FileChecker
{
	/**@param {string} name*/
	constructor(name)
	{
		super(name);
	}
	validate()
	{}
}

test("exposes name and type", () =>
{
	const stub = new Stub("pepe");
	assert.equal(stub.name, "pepe");
	assert.equal(stub.type, "file");
});

test("refuses names containing colons at construction", () =>
{
	assert.throws(() => new Stub("pepe:args"), /must not contain “:”/);
});

test("an unimplemented validate throws", () =>
{
	assert.throws(() => new Checker("suelta", "folder").validate(""), /has not yet been implemented/);
});
