# Placing e2ed locators in application code with create-locator

These rules apply to adding, moving or reviewing locator markup (`locator(…)`, `getTestId(…)`, `testId` props,
`data-test-*` attributes) in React application code, including when a test needs an element that is not marked yet.
How tests and page objects use locators is the document `code-rules`.

The application creates its locator functions once with `createSimpleLocator` from create-locator:

```ts
export const {locator, getTestId} = createSimpleLocator({attributesOptions, isProduction});
```

`locator` returns attributes to spread onto DOM nodes; `getTestId` builds a `testId` string for child components.
When `isProduction` is `true`, `locator` returns `{}` and `getTestId` returns `''`: no test attributes are rendered.

## 1. Imports and the golden rule

Import `locator` and `getTestId` from the one project locator module (the file that calls `createSimpleLocator`)
by its path alias, with the same import shape everywhere. Never import from `create-locator` in a feature component,
never add a second initializer, never reach the locator module through `../../..`.

The golden rule has two halves:

1. **`{...locator(…)}` goes on real DOM only**: intrinsic elements (`div`, `button`, `input`, …), never on a React
   component (custom components do not reliably forward spread props to the DOM).

   ```tsx
   <div className="product" {...locator(testId)}>
     ...
   </div>
   ```

   Put the spread last in the attribute list, after every other attribute and spread, so that test-only markup
   stays separate from attributes that affect behavior or layout.

2. **`testId` goes on components only**: a parent passes test markup into a custom component through exactly one
   optional prop, always named `testId`, always typed `testId?: string`. No aliases (`dataTestId`, `e2eId`), no
   other test-only props, no default value.

   ```tsx
   <ProductHeader name="Apple" testId="ProductHeader" />
   ```

   Put `testId` last among props, or where the project rule for props order puts it.

Inside the component, wire that `testId` through `locator` and `getTestId` onto only the DOM nodes a test will
actually target.

**Mark only what tests need.** Do not pre-mark nodes "just in case". Typical candidates are interactive controls
(buttons, inputs, selects, links) and nodes with meaningful text (titles, headings, key labels); add markup only
where a concrete test scenario needs it.

**Locator-only diffs.** When placing locators, change nothing else. Allowed: adding `testId` props, spreading
`{...locator(…)}` and adding the import line. Not allowed: new variables inside the component body, hooks, helpers,
renames, or any refactoring "to make locators easier". A module-scope `const testId = '…'` for a static component is
part of the locator work and is fine.

## 2. Static or dynamic: decide first

**Static component**: on any page it appears in at most one place. A list of identical rows inside one list block
still counts as static: rows are told apart by parameters (section 4), not by calling the row dynamic.

**Dynamic component**: on some page it may appear in two or more distinct places.

Every component is one or the other; decide before writing any markup:

- Rendered inside a component that is already part of the locator tree → dynamic: it takes `testId` from that
  parent, composed with a suffix.
- Used in only one place per page → static: give it a fixed module-level id.

**Static id**: declared at module scope above the component; the binding is camelCase (`testId`), never
`UPPER_SNAKE_CASE`:

```tsx
const testId = 'ProductHeaderButton';

<button {...locator(testId)}>Click me!</button>;
```

If one file defines several static components (rare), give each its own binding right before it:
`const productListTestId = 'ProductList'`.

**Dynamic id**: always comes from the parent:

```tsx
type Props = {children: React.ReactNode; testId?: string};

function Button({children, testId}: Props) {
  return <button {...locator(testId)}>{children}</button>;
}
```

If you classify a component as dynamic, do not stop in its file: go up to the parent that renders it and add
`testId={getTestId(parentTestId, 'childSegment')}` there. For a large new block, work top-down: establish ids at the
highest owner, then descend to the leaf DOM nodes.

`testId` is always an optional string prop, strictly without a destructured default (`{testId = '…'}`): a default
makes it harder to find in the code where the component is rendered by its `testId`.

## 3. Composing ids for children

`locator` and `getTestId` take any number of parts before an optional parameters object, and join them with the
project separator (`'foo'`, `'bar'` → `foo-bar`). Use extra parts to namespace children:

```tsx
<div {...locator(testId, 'panel', 'head')}>...</div>
<Panel testId={getTestId(testId, 'panel', 'head')} />
```

Pass parts variadically, never nest one call inside another:

```tsx
// Bad
<div {...locator(getTestId(testId, 'panel'), 'head')}>...</div>
<Panel testId={getTestId(getTestId(testId, 'panel'), 'head')} />
```

The same applies to the test side: `findByTestId(testId, 'panel', 'head')`, never
`findByTestId(getTestId(testId, 'panel'), 'head')`.

When a component marks several children, each gets a distinct suffix off the parent base.

## 4. List rows: parameters, not indexes

The last argument may be a plain object of parameters. It does not join into the `testId` string: it becomes
separate `data-*` attributes for more specific queries.

The root DOM node of every list item gets a parameter with a value the test already knows: a friendly id, a SKU, an
id returned by an entity helper, not an internal row id that a test cannot look up independently. React `key` is
often the right choice, when it is itself one of these.

**Write the parameter key in lowercase, on both sides.** create-locator does not normalize casing: the key becomes
the attribute suffix literally. `chipId` produces `data-test-chipId`, which is not a valid lowercase HTML `data-*`
name and can log a React warning; worse, a casing mismatch between where the app writes it and where a test reads it
never matches, and fails as a plain "element not found" with no hint about casing.

```tsx
{
  productList.map((product) => (
    <div key={product.friendlyId} {...locator(testId, 'item', {productid: product.friendlyId})}>
      <button {...locator(testId, 'button')}>Click me!</button>
    </div>
  ));
}
```

Keys with `null` or `undefined` values emit no attribute.

**A positional index in this markup is wrong**: it breaks as soon as the order or filtering changes. Reading
already-marked rows by position inside a page object is a different question (document `code-rules`, "Lists in page
objects").

## 5. Quick decision checklist

| Situation                                        | What to do                                                                               |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| Mark one obvious region of a page                | module-level `const testId = 'MyWidget'`; `{...locator(testId)}` on the DOM node         |
| Component may appear in several places on a page | dynamic: the parent passes `getTestId(…, 'suffix')`; the child spreads `locator(testId)` |
| Distinguish list rows                            | parameters object on the row root node with the entity id (section 4)                    |
| Forward marking into a child component           | `getTestId(testId, 'child')` for the prop; `locator` stays inside the child              |
| Feature off or marking optional                  | omit `testId`: empty parts make `locator` return `{}`                                    |
| The element a test needs has no markup at all    | decide static or dynamic (section 2) first, then wire from the highest owner down        |

## 6. Full semantics of composing ids

Read this when an id is not rendered, collapses unexpectedly, or you need to know exactly what ends up in the DOM.

**Parts** are stringified with `String(…)` (strings, numbers, booleans) and joined with the project
`testIdSeparator`: `locator(testId, 212, true)`.

**What collapses an id to empty.** If any part is `''`, `null` or `undefined`, the result is empty: `locator`
returns `{}`, `getTestId` returns `''`. So if a parent omits `testId`, both `locator(testId, 'child')` and
`getTestId(testId, 'child')` are empty, the same way as in production. This is why an optional `testId?: string` is
safe to thread through a tree: an unmarked branch produces no attributes instead of ids like `undefined-child`.

**Parameters object** (the last argument) never joins into the `testId` string:

- the attribute name is `parameterAttributePrefix + key` verbatim, without any casing normalization;
- the value is `String(value)` for every entry whose value is not `null` or `undefined` (those keys are skipped);
  booleans and numbers stringify (`true` → `"true"`, `12` → `"12"`);
- parameters may follow suffix parts: `locator(testId, 'panel', {id: 313, ismobile: true})`.

**`getTestId`** takes the same arguments as `locator` but returns only the joined string; a trailing parameters
object is ignored. If `testId` is missing or the chain collapses, it returns `''`, and any downstream
`locator('', …)` stays empty:

```tsx
export function Container({testId}: {testId?: string}) {
  return (
    <div {...locator(testId, 'root')}>
      <Panel testId={getTestId(testId, 'panel')} />
    </div>
  );
}
```

**Behavior of `createSimpleLocator`.** It builds the `testId` by joining all non-object arguments with
`testIdSeparator` until a trailing object or the end; `null`, `undefined` or `''` in any part collapses the whole
id. `locator` sets the `testIdAttribute` (for example, `data-test-id`) and, when the last argument is an object,
adds `parameterAttributePrefix + key` for each non-nullish value. `getTestId` returns the joined string and never
includes parameter keys.
