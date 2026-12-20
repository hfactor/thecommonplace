---
title: Watching
description: "Films and series that stayed with me."
layout: listing
listingType: watching
outputs: ["HTML", "SectionData"]
# A film has no modal and no page: its poster links to the film's page (`link`), like a coffee's label.
cascade:
  - target:
      kind: page
    build:
      render: never
      list: always
    sitemap:
      disable: true
---
Films and series I could talk about for far too long, if you let me. A personal record of things I've watched, favourites I've revisited and discoveries worth passing along.
