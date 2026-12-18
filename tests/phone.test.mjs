import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readPhone, showPhone } from '../src/lib/phone.ts'

const india = { code: '91', digits: 10 }

test('the same number is understood however it is typed', () => {
  for (const typed of ['9876543210', '98765 43210', '09876543210', '+91 98765 43210', '+91-98765-43210', '919876543210', '0091 98765 43210'])
    assert.equal(readPhone(typed, india), '919876543210', typed)
  assert.equal(readPhone('9187654321', india), '919187654321', 'a local number that starts with 91')
  assert.equal(readPhone('+94 77 123 4567', india), '94771234567', 'another country')
})

test('a number that is too short, too long or not a number is refused', () => {
  for (const typed of ['', '98765', '98765432101', '+91 98765', '+', 'call me', 'a@example.com', '+1234567890123456'])
    assert.equal(readPhone(typed, india), null, typed)
})

test('numbers are easy to read', () => {
  assert.equal(showPhone('919876543210', india), '+91 98765 43210')
  assert.equal(showPhone('94771234567', india), '+94771234567')
})
