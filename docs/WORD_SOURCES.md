# Sources of the built-in words

`src/content/common/bank-nouns-*.ts`, `bank-verbs.ts` and `bank-other.ts` (2,206 words) were written for this app.

`bank-extra-*.ts` (7,794 words) was generated from open data, downloaded on 2 December 2026:

| What | Source | Licence |
|---|---|---|
| Meanings, articles, plurals | English Wiktionary, extracted by [kaikki.org](https://kaikki.org/dictionary/German/) | CC BY-SA 4.0 |
| Example sentences and translations | [Tatoeba](https://tatoeba.org) | CC BY 2.0 FR |
| Word frequency | [FrequencyWords](https://github.com/hermitdave/FrequencyWords) | CC BY-SA 4.0 |

Changes made: entries were selected, meanings shortened, topics assigned and levels (B1, B2, C1) estimated from how often a
word is used. A word was only kept if a Tatoeba sentence contains it and the translation contains its meaning. Sensitive
content was filtered by keyword. `word-sources.tsv` lists the Tatoeba ids (`https://tatoeba.org/sentences/show/<id>`).

Because of the Wiktionary and FrequencyWords licences, `bank-extra-*.ts` is available under CC BY-SA 4.0.
