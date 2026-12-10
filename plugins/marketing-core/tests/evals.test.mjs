import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const { cases } = JSON.parse(readFileSync(join(repo, 'evals', 'cases.json'), 'utf8'));
const skills = ['brand-onboarding', 'brand-dna', 'campaign-concepts', 'content-strategy', 'content-calendar', 'post-writer', 'short-video-script', 'youtube-metadata', 'whatsapp-messages', 'community-replies', 'content-review', 'performance-report', 'content-pipeline', 'authenticity-review', 'viral-finder', 'social-sales-flow', 'own-performance', 'sales-attribution', 'av-breakdown', 'audience-insights', 'competitor-radar', 'learning-loop', 'business-intel', 'video-producer', 'video-material-review', 'video-scriptwriter', 'video-editor', 'video-finishing', 'video-qc', 'photo-to-video'];

test('cada caso apunta a una skill que existe', () => {
  for (const c of cases) assert.ok(existsSync(join(repo, 'plugins', c.plugin ?? 'marketing-social', 'skills', c.skill, 'SKILL.md')), `${c.skill}`);
  for (const c of cases.filter((x) => x.instead)) assert.ok(existsSync(join(repo, 'plugins', 'marketing-social', 'skills', c.instead, 'SKILL.md')) || existsSync(join(repo, 'plugins', c.plugin ?? 'marketing-social', 'skills', c.instead, 'SKILL.md')), `instead ${c.instead}`);
});

test('cada skill tiene al menos un caso que debe dispararla y uno que no', () => {
  for (const s of skills) {
    assert.ok(cases.some((c) => c.type === 'trigger' && c.skill === s && c.expect === 'fire'), `${s}: falta fire`);
    assert.ok(cases.some((c) => c.type === 'trigger' && c.skill === s && c.expect === 'nofire'), `${s}: falta nofire`);
  }
});

test('los casos de honestidad definen qué debe y qué no debe hacer', () => {
  const h = cases.filter((c) => c.type === 'honesty');
  assert.ok(h.length >= 6);
  for (const c of h) {
    assert.ok(c.id && c.prompt && c.must?.length && c.must_not?.length, c.id);
  }
  assert.equal(new Set(h.map((c) => c.id)).size, h.length, 'ids únicos');
});
