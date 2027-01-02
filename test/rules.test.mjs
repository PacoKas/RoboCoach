import test from 'node:test';
import assert from 'node:assert/strict';
import { find } from '../src/rules.mjs';

const pages = ['Table of contents', 'Note is completely in corresponding-coloured note 20 120\ntarget area (including grey border) and upright\nA run takes 120 seconds'];

test('a quote from the score table is found although its points are in the middle', () => {
  const quote = 'Note is completely in corresponding-coloured note target area';
  assert.equal(find(quote, 2, pages, true), 2);
  assert.equal(find(quote, 2, pages), 0);
});

test('a rule with another number, or words that are not there, is not accepted', () => {
  assert.equal(find('A run takes 90 seconds', 2, pages), 0);
  assert.equal(find('Coaches may not touch the robot', 2, pages, true), 0);
  assert.equal(find('A run takes 120 seconds', 1, pages), 2);
});
