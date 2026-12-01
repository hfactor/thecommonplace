---
title: Articles
aliases: ["/article/"]
description: "Rough Notes, a podcast and article series."
layout: listing
listingType: articles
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
