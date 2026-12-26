import { ADMIN_WHATSAPP, PHONE_HOME, TUITION_NAME } from '../config'
import { readPhone } from './phone'
import type { Account } from './types'

/** Opens a chat with the message already typed. The person still has to press Send. */
const chat = (number: string, text: string) => `https://wa.me/${number}?text=${encodeURIComponent(text)}`

/** From someone reading the home page to the tuition. */
export const askAboutClasses = (number: string) => chat(number, `Hello! I want to know more about ${TUITION_NAME}.`)

/** From a new parent or teacher to the tuition. Null until ADMIN_WHATSAPP is filled in. */
export function askToApprove(a: Pick<Account, 'wants' | 'name' | 'child_name'>) {
  const admin = readPhone(ADMIN_WHATSAPP, PHONE_HOME)
  const who = a.wants === 'teacher' ? `I am a teacher. My name is ${a.name}.` : `My child’s name is ${a.child_name}.`
  return admin && chat(admin, `Hello! I registered at ${TUITION_NAME}. ${who} Please activate my account.`)
}

/** From the tuition to someone who was just approved. Null when they gave no number. */
export function tellApproved(a: Pick<Account, 'wants' | 'child_name' | 'whatsapp'>) {
  const whose = a.wants === 'family' && a.child_name ? `${a.child_name}’s account` : 'Your account'
  return a.whatsapp && chat(a.whatsapp, `Hello! ${whose} at ${TUITION_NAME} is approved. Open it here: ${location.origin}/sign-in`)
}
