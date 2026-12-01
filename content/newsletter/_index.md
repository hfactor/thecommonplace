---
title: Newsletter
description: "This&That, a monthly update on Substack."
layout: listing
listingType: newsletter
outputs: ["HTML"]
# Each file's full text is a copy kept for later archiving: no page is made for it.
# Only its front matter is used, for the card and its panel.
cascade:
  - target:
      kind: page
    build:
      render: never
      list: always
    sitemap:
      disable: true
---
