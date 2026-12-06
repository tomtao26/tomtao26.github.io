# Yixin Tao’s academic homepage

GitHub Pages builds this site with Jekyll. Fonts and the interactive surface are all served locally.

## Local preview

On a new machine with Ruby and Bundler, install the preview dependencies once.

```sh
BUNDLE_GEMFILE=Gemfile.preview BUNDLE_PATH=.bundle/gems bundle install
```

Run `ruby preview.rb` and visit [the local homepage](http://127.0.0.1:4000). To rebuild without a server, run `ruby preview.rb --build`. The generated HTML goes in `_site`.

## Editing

Change profile fields and paper records in `index.md`. The biography and career history are in `_layouts/home.html`.

Add a paper under `publications` or `working_papers`. Each list groups entries by year, newest first, with undated entries last. Within each year the source order is preserved. Use the year of first public release for working papers.

```yaml
  - title: "Paper title"
    topic: "Markets"
    url: "https://example.com/paper"
    author_prefix: "with"
    authors: "Coauthor One and Coauthor Two"
    venue: "Conference or Journal"
    year: "2026"
```

- Choose Markets, Auctions, Learning or Optimization.
- Omit `author_prefix` if the authors include Yixin Tao. Omit `url` if there is no public version.
- Optional display fields include `conference_version` and `note`. The `status` field is for record keeping.

## Sources

- [SUFE faculty biography](https://scai.sufe.edu.cn/tyx/main.htm)
- [Institute for Theoretical Computer Science](https://itcs.sufe.edu.cn/10452/list.htm)
- [DBLP bibliography](https://dblp.org/pid/133/3849.html)
- [ORCID attribution](https://pubsonline.informs.org/doi/10.1287/moor.2024.0525)
- [EC 2026 conference title](https://ec26.sigecom.org/program/accepted-papers/) and [revised preprint](https://arxiv.org/abs/2602.18038)
- [STOC 2026 proceedings](https://acm-stoc.org/stoc2026/toc.html)
- [WINE 2026 accepted papers](https://wine2026conf.github.io/#accepted-papers)
- [IEEE/ACM Transactions on Networking article](https://doi.org/10.1109/TNET.2014.2322104)
- [Zhengyang Liu’s working papers](https://lozycs.github.io/) and [Zhihao Gavin Tang’s research](https://zhihaotang.com/)

Yixin Tao is a non-tenured associate professor. Journal entries use the issue year when available. Font licenses are in `assets/fonts`.
