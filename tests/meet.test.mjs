import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readMeet } from '../src/lib/meet.ts'

test('a Google Meet link is understood however it is pasted', () => {
  for (const typed of ['https://meet.google.com/abc-defg-hij', ' meet.google.com/abc-defg-hij ', 'abc-defg-hij', 'ABC-defg-hij', 'https://meet.google.com/abc-defg-hij?authuser=0', 'http://meet.google.com/abc-defg-hij/'])
    assert.equal(readMeet(typed), 'https://meet.google.com/abc-defg-hij', typed)
})

test('anything that is not a Google Meet link is refused', () => {
  for (const typed of ['', 'https://meet.google.com/', 'https://meet.google.com/new', 'https://example.com/abc-defg-hij', 'https://meet.google.com.example.com/abc-defg-hij', 'javascript:alert(1)', 'https://zoom.us/j/123', 'abc-defg-hijk', 'abcdefghij'])
    assert.equal(readMeet(typed), null, typed)
})
