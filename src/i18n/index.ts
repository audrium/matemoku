import { useStore } from '../storage/store'
import { en } from './en'
import { lt } from './lt'

export const messages = { lt, en }

export function useT() {
  return messages[useStore().lang]
}
