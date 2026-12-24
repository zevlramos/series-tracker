# Every Series is designed around its franchise

The maintainer wants each page to embody its franchise and feel unique, in interaction and motion as well as look, as if made by a masterful front-end designer who is a fan. The skills aimed lower: `create-series` derived colors and fonts by default and offered a designed page once, as an extra.

## The decision

- A Series is finished when its design ships. `create-series` hands every new Series to `theme-series`. A tokens-only page is a placeholder, used when the maintainer defers the design.
- A design starts from something fans remember using, and may bring its own structure ([ADR-0019](0019-series-views-over-a-shared-core.md)). Paged stays the right choice when the idea already is a list with a page per Entry, as in Final Fantasy 7.
- It covers the Series' home panel too.

This replaces "config is the default path" in [ADR-0001](0001-shared-shell-with-overrides.md). It also retires the checkpoint in [ADR-0010](0010-two-layer-theme-structure-vs-surface.md): structure is chosen with the concept, which the maintainer approves before any code, so there is no separate stop to ask shared or one-off. The Shell still owns data, links, history, keys and focus, so designs differ without losing those.

## Cost

A new Series takes longer, and each one carries code of its own to maintain. The set of Series is small and personal, so uniqueness is worth more here than uniformity.
