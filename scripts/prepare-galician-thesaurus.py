"""Convert the attributed Galnet LMF archive into the editor's MyThes format."""

import gzip
import sys
import tarfile
from collections import defaultdict
from pathlib import Path
from xml.etree import ElementTree


def convert(archive_path, destination):
    with tarfile.open(archive_path, "r:gz") as archive:
        member = next(entry for entry in archive if entry.isfile() and entry.name.endswith(".xml"))
        with archive.extractfile(member) as source:
            lexicon = ElementTree.parse(source).find("./Lexicon[@language='gl']")

    terms_by_synset = defaultdict(set)
    synsets_by_term = defaultdict(set)
    for entry in lexicon.findall("LexicalEntry"):
        term = entry.find("Lemma").attrib["writtenForm"].strip()
        if not term or any(separator in term for separator in "|\n\r"):
            continue
        for sense in entry.findall("Sense"):
            synset = sense.attrib["synset"]
            terms_by_synset[synset].add(term)
            synsets_by_term[term].add(synset)

    lines = ["UTF-8"]
    for term, synsets in sorted(synsets_by_term.items()):
        meanings = [
            "-|" + "|".join(sorted(terms_by_synset[synset] - {term}))
            for synset in sorted(synsets)
            if len(terms_by_synset[synset]) > 1
        ]
        if meanings:
            lines.extend([f"{term}|{len(meanings)}", *meanings])

    Path(destination).write_bytes(gzip.compress(("\n".join(lines) + "\n").encode(), mtime=0))


if __name__ == "__main__":
    convert(*sys.argv[1:])
