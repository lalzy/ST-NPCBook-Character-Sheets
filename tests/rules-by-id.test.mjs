// Settings keep only the active rules template's id; the rules are fetched by it at start. Built-ins are never stored.
import test from 'node:test';
import assert from 'node:assert/strict';
import { activeRules, applyRules } from '../src/core/context.js';
import { GENERIC_RULES } from './fixtures/generic-rules.mjs';
import { MODULE } from '../src/core/constants.js';

const withSettings = (stored) => {
    const es = { [MODULE]: stored };
    globalThis.SillyTavern = { getContext: () => ({ extensionSettings: es, saveSettingsDebounced() {} }) };
    return es;
};

test('new install: None by id (the only built-in); the removed Generic id falls back to None', () => {
    let es = withSettings(undefined);
    assert.deepEqual(activeRules(), {});
    assert.equal(es[MODULE].rulesTemplates.active, 'builtin:none');
    assert.ok(!('rules' in es[MODULE]));
    es = withSettings({ rulesTemplates: { active: 'builtin:generic', items: {} } });
    assert.deepEqual(activeRules(), {});
    // an older install's stored rules: kept as a template of its own
    es = withSettings({ rules: structuredClone(GENERIC_RULES) });
    assert.equal(activeRules().name, GENERIC_RULES.name);
    assert.ok(!('rules' in es[MODULE]));
    applyRules();
});

test('the user\'s own template is read by its id', () => {
    withSettings({ rulesTemplates: { active: 'my-world', items: { 'my-world': { name: 'My world', rules: { name: 'My world', attrBase: 12 } } } } });
    assert.equal(activeRules().attrBase, 12);
});
