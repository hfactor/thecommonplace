---
title: Coffee
description: "Coffee I have tasted, and who roasted it."
layout: listing
listingType: coffee
outputs: ["HTML", "SectionData"]
# A coffee has no modal and no page: its label links to the coffee's page, or to its roaster's site.
cascade:
  - target:
      kind: page
    build:
      render: never
      list: always
    sitemap:
      disable: true
---
