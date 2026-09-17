import { NodeTypes } from "packages/compiler-core/src/parse"

// export function sum(...args) {
//     let sum = 0
//     for (let i = 0; i < arguments.length; i++) {
//         sum += arguments[i]
//     }
//     return sum
// }

export const isText = (node) => node.type === NodeTypes.INTERPOLATION || node.type === NodeTypes.TEXT
export const isOn = (key: string) => /^on[^a-z]/.test(key)
export const isString = (value: unknown): value is string => typeof value === 'string'
export const isArray = (value: unknown): value is any[] => Array.isArray(value)
export const isFunction = (value: unknown): value is Function => typeof value === 'function'
export const isObject = (value: unknown): value is Record<any, any> => value !== null && typeof value === 'object'
export const hasChanged = (newVal: any, oldVal: any): boolean => !Object.is(newVal, oldVal)
export const extend = Object.assign
export const toDisplayString = (val: unknown): string => String(val)


/**
 * @空对象
 */
export const EMPTY_OBJ = {}
