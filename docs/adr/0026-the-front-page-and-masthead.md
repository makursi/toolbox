# 26. The Front Page and Masthead

Accepted for #405.

## Context

Visitors should be able to find every Tool immediately. A redirect hid the rest
of the collection, while a persistent Category sidebar took horizontal space
from the media workbenches. The owner chose 白日梦邮报 and supplied British
newspaper fronts from around 1900.

## Decision

Serve the Front Page at `/`. The first Tool in Registry order leads the edition.
Keep each remaining Category together and balance the groups across two side
columns. Omit empty groups from the edition while keeping all six destinations
in the Sections index.

The Masthead links home. On the Front Page, pair the Chinese name with the
subtitle The Daydream Post. Inner pages keep a compact nameplate. Show the
processing notice in both layouts, including the editor's upload exception.
Retire sidebar state and keep the colour preference.

Use serif headlines, vermilion, column rules and monochrome owner-provided
Marcus photographs and short fictional vignettes. Keep functional icons, native
links, one generated Primitive layer and modern working controls. Treat
illustrations as decoration. Keep previews, authored content and exports
independent of the newspaper typography and filters.

## Consequences

This supersedes the visual restrictions on accent, display type and rounded
geometry in ADR-0007 and ADR-0018, and the landing redirect and sidebar
decisions in ADR-0025, including #358 and #363. Category and Tool addresses stay
stable. At 1280×900 and 1440×900 the #398 media workbenches still fit one
viewport. The Instrument measures the visible index, responsive columns and main
area directly. See [the design doc set](../../apps/web/docs/design.md) for
dimensions and acceptance checks.
