// Settings keep only the active rules template's id; the rules are fetched by it at start. Built-ins are never stored.
import test from 'node:test';
import assert from 'node:assert/strict';
import { activeRules, applyRules } from '../../src/core/context.js';
import { MODULE } from '../../src/core/constants.js';

const withSettings = (stored) => {
    const es = { [MODULE]: stored };
    globalThis.SillyTavern = { getContext: () => ({ extensionSettings: es, saveSettingsDebounced() {} }) };
    return es;
};


test('the user\'s own template is read by its id', () => {
    withSettings({ rulesTemplates: { active: 'my-world', items: { 'my-world': { name: 'My world', rules: { name: 'My world', attrBase: 12 } } } } });
    assert.equal(activeRules().attrBase, 12);
});
