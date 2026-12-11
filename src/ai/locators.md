# Guide: Placing E2E Locators in React (JSX) with `create-locator`

This document is written for **AI-assisted coding tools** and human developers. It explains how to mark UI for end-to-end tests when the app uses `createSimpleLocator` from **create-locator** (see [`index.ts`](https://github.com/joomcode/create-locator/blob/main/index.ts)). The runtime exports **`locator`** (spreads onto DOM nodes) and **`getTestId`** (builds a string `testId` for child components).

Initialization (app code) is typically:

```ts
export const {locator, getTestId} = createSimpleLocator({attributesOptions, isProduction});
```

When `isProduction` is `true`, **`locator` returns `{}` and `getTestId` returns `''`**—no test attributes are rendered.

---

## 1. Imports and the golden rule

### Import `locator` and `getTestId` from one locator utilities file (bare import)

In **application** code, **`locator`** and **`getTestId`** must **always** be imported from **one** project file—the **locator utilities module** that calls `createSimpleLocator` and re-exports both functions. Use a **bare import** of that module (a single non-relative specifier, typically a path alias such as `utils/locator`). Do **not** import from `create-locator` in feature or page components, do **not** add second copies of the initializer, and avoid long `../../..` relative paths to the utilities file.

```tsx
import {getTestId, locator} from 'utils/locator';
```

The string after `from` is project-specific (`utils/locator`, `app/locator`, etc.); the invariant is **one canonical utilities file** and **the same import shape everywhere**, so `attributesOptions`, `isProduction`, and runtime behavior stay aligned.

### Golden rule: `locator` on DOM only; `testId` on components only

**Two parts:**

1. **`{...locator(...)}` only on real DOM** — spread **`locator(...)` only on intrinsic HTML/JSX elements** (`div`, `button`, `input`, `span`, etc.), **never on React components**. Custom components do not reliably forward arbitrary spread props to the DOM.

   ```tsx
   <div className="product" {...locator(testId)}>
     ...
   </div>
   ```

   **Ordering:** put **`{...locator(...)}` last** in the JSX attribute list—**after** every other attribute and **after** any other attribute spreads—so test-only markup stays separate from attributes that affect layout, semantics, events, or other app behavior.

2. **`testId` only on components** — when a parent must pass test markup into a **custom component**, it passes **exactly one** optional prop for that purpose: the name is **always `testId`** (no aliases such as `dataTestId` or `e2eId`). In TypeScript, type it **always** as **`testId?: string`**, without a default value. Do not thread locator attributes or other ad hoc “test props” through the public props API for this use case.

   ```tsx
   <ProductHeader name="Apple" testId="ProductHeader" />
   ```

   **Ordering:** put **`testId` last** among props—**after** every prop that affects how the component behaves. If the project instead enforces **alphabetically sorted** props, place **`testId`** according to that rule (it will **usually** still end up near the end, since **`t`** is late in the alphabet).

Inside the component, consume that **`testId`** and wire it through **`locator` / `getTestId`** onto **only those DOM nodes that tests will actually need to target**—not on every element the component renders (see §2 for static vs dynamic `testId`).

**Mark only what tests need:** add locators **sparingly**. Do **not** pre-mark every DOM node “just in case”—that clutters the code, and most nodes never need a stable handle in E2E tests. Typical candidates are **interactive controls** (buttons, inputs, selects, links) and nodes that carry **meaningful copy** (titles, headings, key labels). **Add or extend locator markup only where the task explicitly asks for it** for a concrete test scenario; avoid speculative tagging.

**Locator-only diffs:** when placing locators, do **not** change the component for any other reason. Allowed edits are **only**: adding **`testId`** props where the contract calls for them, spreading **`{...locator(...)}`** on JSX, and adding **`import`** lines at the **top of the file** for **`getTestId`** and **`locator`** from the app’s locator utilities module as needed. Do **not** introduce **new variables inside the component body** (no extra `const` / `let` / hooks / helpers “to make locators easier”); module-scope bindings such as **`const testId = '...'`** for static components (§2.2) stay outside the component function and are fine when they are part of the locator work.

**Locators never change how the app works.** This is an architectural rule: test markup is a passive layer over the app, invisible in production.

- Do **not** add React state, effects, or extra renders only to compute a locator or a parameter value.
- Do **not** make any app logic depend on whether locators are rendered (for example, on the production mode).
- Do **not** add test attributes by hand (`data-testid`, `data-test-*`, custom attributes) and do **not** concatenate id strings yourself: all markup goes through **`locator`** and **`getTestId`** only.
- Do **not** change the layout for locators: no wrapper elements and no extra test-only props on shared components just to have a node to mark.

---

## 2. Static vs dynamic `testId` (prop on components)

Section 1 defines the **`testId?: string`** contract. Here we define **static vs dynamic components** and the matching **`testId` values** (constant in the file vs passed from props). The same vocabulary applies to both: a **static** component uses **static** locator ids; a **dynamic** component always receives a **dynamic** `testId` from its parent.

### 2.1 Definitions: static vs dynamic **components**

**Static component** — on any given page of the application, that component type appears **in at most one place** (one region of the screen). It is not rendered in two unrelated slots on the same page.

**Lists:** If a **list** of items of the same component type is rendered **in a single list block** (e.g. a list of cart line items), that component type still counts as **static** with respect to placement: there is still only one such list on the page. **Telling rows apart** inside the list is handled separately with locator **parameters** in §4 — not by saying the row component is “in two places.”

**Dynamic component** — on **some** page, the same component type **may appear in two or more distinct places** (two separate regions that both render that component). Equivalently: if it is not static in the sense above, it is **dynamic**.

Every component type, for locator purposes, is **either static or dynamic** (mutually exclusive).

**Workflow for new markup:** when you add locators to a component that **does not** yet have any, **first** decide whether that component is **static** or **dynamic**. If whoever filed the task did **not** say explicitly, infer it from the definitions above and from usage in the codebase.

- If the component is rendered **inside** another component that is **already** part of the locator tree (already marked for tests), treat it as **dynamic**: it **must** take **`testId` from that parent** (composed with suffixes as in §2.2 / §3).
- If searching the project shows the component is used **only in one place** in the app—or **at most one place per page**, consistent with the static definition—treat it as **static** and give it a **fixed** (file-level) `testId` / `locator` strings as in §2.2.

If you classify the component you are marking as **dynamic**, do **not** stop at its own file: **go up** the React tree to the **parent** that renders it and add the **`testId={...}`** prop there, with a value **computed in the parent** (typically by **suffixing** with **`getTestId`**, e.g. **`getTestId(parentTestId, 'childSegment')`**).

For the same reason, when you introduce locators for a **large new UI block**, it is usually easiest to work **top-down**: start at the **highest** parent that owns the subtree, establish ids there, then move **down** level by level into nested components until you reach **leaf** DOM nodes with final **`locator(...)`** calls.

### 2.2 Static vs dynamic **`testId` values**

**Static `testId` (locator id string)** — a **fixed** string used in **`locator(...)`** on DOM nodes in that component, **or** passed to **child** components as the **first segment** of their **`testId`** (the **base** the parent extends with **`getTestId`** / extra **`locator`** parts), when **the surrounding component is static**. The value **does not** come from props.

A file that defines a **static** component should declare the id **at module scope**, **above** the component, as **`const testId = 'someStringLiteral';`**. Use that binding in **`locator(testId)`/`getTestId(testId, ...)`** (and related calls) in the same file, instead of repeating the literal: if the component later becomes dynamic (gets a `testId` prop), the locator calls do not change, and the code stays uniform. No `as const` is needed: the type of a primitive literal is already the exact literal type.

**Ids are literals so that they can be found.** A `testId` and all its parts are written in the code as literals so that a plain text search for the id finds every place where it is marked (in the app) and used (in the tests). For the same reason a static `testId` is **never exported**: it is defined in the same file where it is used (the file of the component), not in a shared constants file imported by the component and by a page object. A dynamic `testId` comes from props.

```tsx
const testId = 'ProductHeaderButton';

// ...
<button {...locator(testId)}>Click me!</button>;
```

**`testId` values live in one namespace for the whole application**: they must be **unique across the project**, so they are long enough to describe the whole context of their component. Short generic ids (`'FindLink'`, `'MarginBlock'`, `'Comment'`, `'PageTitle'`) are not allowed: the same id appears somewhere else sooner or later and makes a test silently find the wrong element; prefer `'ShopConnectionFindLink'`. The only exception is a base component that is single in the whole project: the one `Header` may well have the id `'Header'`. If there is a **`testId` of the parent context**, derive the id from it, even for a static block.

Searching **inside a parent** in tests does **not** make a generic id safe: components get nested into each other (often later, in other changes, by other developers). With `<div {...locator('Foo')}>{showComment && <p {...locator('Comment')} />}<Bar /></div>`, where `Bar` also renders `locator('Comment')`, a page object selector `locator('Foo').findByTestId('Comment')` finds the comment of `Bar` when `Foo` has none, and the check passes although it must fail. `locator(testId, 'Comment')` has no such problem. How exactly ids are formed is up to the project (camelCase words without separators are recommended, §3): look at the existing ids in neighbouring files and follow them; when in doubt, the name of the component itself is a fine id.

**Recommendation:** if a component has **one root element** wrapping all its content, put **`locator(testId)` without a suffix** on that root. Then a test can check that the component is on the page and search for its child locators inside the root.

Do **not** name these bindings in **`UPPER_SNAKE_CASE`** like generic application constants.

If one file defines **several** static components (this should be **rare**), give each its own **camelCase** binding, still at the top level and **immediately before** the corresponding component—e.g. **`const productListTestId = 'ProductList'`** for **`ProductList`**, and so on.

**Dynamic `testId`** — a **varying** string **passed in from the parent** via the **`testId`** prop. A dynamic component **always** declares **`testId?: string`** and **must** receive its marking value from above; it does **not** invent a file-level `testId` for its own root in isolation.

```tsx
type Props = {children: React.ReactNode; testId?: string};

function Button({children, testId}: Props) {
  return <button {...locator(testId)}>{children}</button>;
}
```

The parent is responsible for passing a **unique** string for that instance.

`testId` must always be an optional string prop, strictly **without a destructured default** (`{testId = '...'}`) — a default makes it harder to find where the component is rendered in the code by its `testId`.

When a component defines **several child locators**—which is the **usual** case: multiple **`locator(...)`** spreads on DOM nodes and/or **`testId`** props on child components—**each** of those children must receive a **distinct** id derived from the parent’s base. Achieve that by **suffixing** the parent’s `testId`: either pass the extra part **into `locator`** on a DOM node, e.g. **`<div {...locator(testId, 'submit')}>`**, or, when forwarding a **`testId`** prop into a child component, **compose** the string with **`getTestId`**, e.g. **`<Button testId={getTestId(testId, 'submit')} />`**. Details of multiple parts and separators are in §3.

### 2.3 Nested custom components inside an already marked tree

**Rule:** Any **custom child component** that must be marked for tests **inside** a component that is already part of the locator story (whether that parent is static or dynamic) is **dynamic for marking purposes**: it **must** accept **`testId` from its parent**, with the parent supplying the appropriate **suffix** via **`getTestId(testId, ...)`**.

So the locator tree **decomposes** into:

- **Static components** — each uses **its own permanent** id strings in the file for DOM it owns directly; they act as **anchors** on the page.
- **Inside** each such static (or higher dynamic) subtree: a **tree of dynamic components**, each taking **`testId` from its parent**, extended with **suffixes** (or equivalent composition) so every marked child stays unique.

The `testId` of a child is derived from the `testId` of its parent component **even when the child’s DOM is not inside the parent’s DOM** (a popup, a dialog or a tooltip rendered at the end of `body`, a portal): composition follows the component tree, not the DOM tree.

### 2.4 Several copies of a static component on one page

Sometimes a **static** component is still rendered **more than once** in the DOM — for example, a **mobile** and a **desktop** version of the same block, one of them hidden by CSS — so its selector does not find **one** element. Such a component **stays static**: copies of one block are not “distinct places” in the sense of §2.1, and a dynamic `testId` is only for a component that really appears in different places of a page as different instances. Then:

- if the component **knows** which copy it is, tell the copies apart with a **boolean parameter** of the locator (e.g. **`{isMobile}`**, see §4);
- if it does **not** know (the same element is created once and inserted in two places), do **not** add such a flag only for locators: put a **`testId`** on the **parents** of the copies instead, and find the component **inside its parent** in the page object.

Rarely, two implementations of the same block that tests never need to tell apart may carry the **same** locators — for example, an old and a new footer, of which only one is on a page. This is an exception: double-check it, and never give the same `testId` to different components otherwise.

---

## 3. Composing `testId` from parts (suffixes for children)

The **`locator`** and **`getTestId`** APIs accept **any number of parts** before an optional **parameters object**. Parts are stringified and joined with **`testIdSeparator`** (e.g. `'foo'` + `'bar'` → `'foo-bar'`).

Use extra parts to **namespace children** under a parent `testId`:

```tsx
<div {...locator(testId, 'panel', 'head')}>...</div>
```

Parts may be **strings, numbers, or booleans** (coerced with `String(...)`):

```tsx
<div {...locator(testId, 212, true)}>...</div>
```

**Parts are static.** A part of a `testId` is a **string literal**, a value of an **enum**, or a value from a **static list in the code** (a module-level array or config object). Anything dynamic — data from the backend, translated text, user input, a template string with data like `` `point-${point.kind}` `` — goes into **parameters** (§4), never into the id.

**A `testId` and its parts contain no hyphens.** An id or a part of several words is written in **camelCase**/**PascalCase** (`'expandButton'`, `'ShopConnectionFindLink'`), without hyphens and underscores (not `'expand-button'`, not `'hotSale_icon'`); a project may set its own casing in its rules. create-locator joins parts with the separator itself, so a composite id is passed **by parts** — `getTestId('HeaderCategory', 'Link')`, not `'HeaderCategory-Link'` — in the app and in tests (`findByTestId('OffersBlock', 'Offer', 'Link')`).

**Pass parts variadically — never nest one call inside another.** Because every part is joined for you, do **not** build a string with `getTestId` and feed it back into `locator`/`getTestId`. Add the extra segments as further arguments instead:

```tsx
// Good — parts passed variadically
<div {...locator(testId, 'panel', 'head')}>...</div>
<Panel testId={getTestId(testId, 'panel', 'head')} />

// Bad — nesting getTestId inside another call
<div {...locator(getTestId(testId, 'panel'), 'head')}>...</div>
<Panel testId={getTestId(getTestId(testId, 'panel'), 'head')} />
```

The same applies to any locator-kit helper built on this API (e.g. a test-side `findByTestId(testId, 'panel', 'head')`): supply the segments as arguments rather than pre-joining them with `getTestId`.

In **page objects** (unlike app code, §1), a composite id used in several places may be kept in a variable or a property — a shared value, not a pre-joined argument of a single call; it holds an id string, not a locator, so it is named **`…TestId`**: `readonly priceLadderTestId = getTestId(this.testId, 'PriceLadder')`, then `new PriceLadder(this.priceLadderTestId, this.self)` for the price ladder of the page and `new PriceLadder(this.priceLadderTestId, variantRow)` for the price ladder of one row. A composite id repeated in the selectors of the inner elements of one component (`locator(this.fileUploaderTestId, 'SearchInput')`, `locator(this.fileUploaderTestId, 'Error')`) is a sign that this component needs its own page object.

**Rules that disable rendering** (both `locator` and `getTestId`):

- If **any part** is `''`, `null`, or `undefined`, the result is **empty** (`locator` → `{}`, `getTestId` → `''`).
- If the parent omits `testId` (`undefined`), then `locator(testId, 'child')` and `getTestId(testId, 'child')` both collapse to empty—no attributes are emitted (same as production mode’s “no markers”, that is for this one chain the library treats the id as absent).

**So no ternaries around locators.** `locator`, `getTestId` and the `testId` prop handle a missing `testId` themselves: write `{...locator(testId, {offerId: offer.id})}` and `testId={getTestId(testId, 'item')}`, never `{...(testId ? locator(testId) : {})}` or `testId={testId ? getTestId(testId, 'item') : undefined}`. A ternary that **chooses one of literal ids** (`isPrimary ? 'PrimaryButton' : 'SecondaryButton'`) is fine, and the parameters object may be built by any logic.

---

## 4. Locator parameters (last argument: plain object)

The **last argument** may be a **plain object** of **parameters**. It does **not** become part of the `testId` string; it becomes **separate `data-*` attributes** for more specific queries.

- Attribute names are **`parameterAttributePrefix` + key** (e.g. `data-test-` + `productId` → `data-test-productid`). Write the keys in **camelCase**, like the rest of the code, readable for humans (**`productId`**, **`isMobile`**, **`cartItemId`**): create-locator lowercases the attribute name itself.
- Values are **`String(value)`** for each entry whose value is **not** `null` or **`undefined`** (those keys are skipped).
- **Booleans and numbers** are allowed and stringify (`true` → `"true"`, `12` → `"12"`), so do **not** wrap values in `String(...)` yourself: `{selected: selected ?? false}`, not `{selected: String(selected ?? false)}`.
- **States of an element** are parameters too: `{selected}`, `{active}`, `{inProcess}` — a test reads or filters by them.

Example (list rows):

```tsx
function CartProductList({productList, testId}: {productList: {id: string}[]; testId?: string}) {
  return (
    <div>
      {productList.map((product) => (
        <div key={product.id} {...locator(testId, 'item', {productId: product.id})}>
          <button {...locator(testId, 'button')}>Click me!</button>
        </div>
      ))}
    </div>
  );
}
```

The row gets a stable `data-testid` plus e.g. `data-test-productid="..."`.

**Lists in general:** when the items of a list get a locator, that locator **always** has **parameters** to tell **one row instance** from another, on the **root DOM node** of each item’s markup (as above) — even if no test needs to tell the rows apart yet: otherwise tests cannot distinguish the items. The analogy with React’s **`key`** is complete: if an element with a locator has a `key`, the locator gets the matching parameter. This does **not** mean marking every list in the code: only lists that tests need (§1, “Mark only what tests need”). Use the **business id** of the entity (e.g. **product id** for a product list) — or the same value you pass as React’s **`key`**, since **`key`** is already chosen to identify rows. The **positional index** of the row is also a good, often convenient parameter, also together with an id (**`{index, productId}`**): a user acts on rows by position (“the first”, “the last”) and does not see ids, and tests often do the same. A test-side `nth(index)` does not replace an index parameter: it counts matches in DOM order and gets confused by hidden copies (mobile and desktop versions), nested matches, cloned carousel slides, order set by CSS, and virtualized or paged lists.

**Parameters object can follow suffix parts:**

```tsx
<div {...locator(testId, 'panel', {isMobile: 'true'})}>...</div>
<div {...locator(testId, 'panel', {id: 313, isMobile: true})}>...</div>
<div {...locator(testId, 'panel', {skipped: null, alsoSkipped: undefined})}>...</div>
```

In the last example, keys with `null` / `undefined` produce **no** extra attributes.

---

## 5. `getTestId`: pass composed ids to child components

`getTestId` has the **same argument shape** as `locator` but returns **only the joined `testId` string**. If the last argument is a **parameters object**, it is **ignored for the `testId` string** (parameters exist for `locator`’s DOM attributes, not for the id string).

Use it when a **child React component** needs a **`testId` prop** derived from the parent’s `testId`:

```tsx
import {getTestId, locator} from 'utils/locator';

export function Container({testId}: {testId?: string}) {
  return (
    <div {...locator(testId, 'root')}>
      <Panel testId={getTestId(testId, 'panel')} />
    </div>
  );
}
```

If `testId` is missing or degenerate (`''` / `undefined` / `null` in a way that collapses the chain per rules above), **`getTestId` yields `''`**, and downstream `locator('', ...)` stays empty—consistent with “no markers unless fully specified”.

---

## 6. Quick decision checklist for AI edits

| Situation                                              | What to do                                                                                                                                                         |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Mark a single obvious region on the page               | Top-level `const testId = 'MyWidgetTitle'` (or per-component `*TestId` if several static components share the file); `{...locator(testId)}` on the DOM node.       |
| Same component may appear in multiple places on a page | Treat as **dynamic**; parent passes composed **`testId`** (often **`getTestId(..., 'suffix')`**); child spreads **`locator(testId)`** on internal DOM (see §2–§3). |
| Need distinct DOM per list item                        | Add **parameters**: the entity id (or the value you pass as React’s **`key`**) and the row **`index`**, both recommended (`{index, productId}`).                   |
| Need to forward marking to a child component           | Use **`getTestId(testId, 'child')`** for the prop; keep **`locator` inside the child** on real elements.                                                           |
| Optional marking / feature off                         | Omit `testId` or rely on empty parts so `locator` returns `{}`.                                                                                                    |

---

## 7. Special cases

**Components that are not ours.** A component of an external library (or an icon component generated from SVG) has no `testId` prop. Spread `{...locator(...)}` on it **only when there is no other way**, and only after checking that it accepts arbitrary `data-*` attributes and passes them to its **root DOM element** — otherwise the markup silently does not work. Slot props of UI libraries that are passed down to DOM elements (for example, MUI `inputProps`) are fine for locators.

**Renamed or removed locators.** When you change or remove an **existing** locator, update its uses in the autotests (selectors of page objects) in the same change.

---

## 8. Implementation reference (behavioral summary)

`createSimpleLocator` (see [`index.ts`](https://github.com/joomcode/create-locator/blob/main/index.ts) of create-locator):

- Builds **`testId`** by joining all non-object arguments with `testIdSeparator` until it hits a trailing object or runs out of parts; **`null` / `undefined` / `''` in parts collapse the whole id**.
- **`locator`** sets `testIdAttribute` (e.g. `data-testid`) and, if the last arg is an object, adds `parameterAttributePrefix + name` for each non-nullish value.
- **`getTestId`** returns that joined string and **does not** incorporate parameter object keys into the id.
