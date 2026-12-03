/**
 * Asserts at the type level that a value has the specified type.
 * This function does not perform any checks at runtime.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function assertType<Type>(value: unknown): asserts value is Type {}
