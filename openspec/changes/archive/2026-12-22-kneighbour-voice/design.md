## Context

kNN-VC replaces each 20 ms frame of a source voice with the average of the k nearest frames of a reference voice. It needs no training, runs on the CPU at about 1.3 × real time, and keeps the words of the source. The Adjutant's effect blurs the words when it is converted, so the conversion runs on the raw voice and the effect comes after.

## Decisions

- **Raw, then convert, then effect.** Converting her finished sound gave poor words; converting the raw Ukrainian voice against her raw voice and adding the effect last keeps both.
- **k = 2.** The owner heard only a small difference between 1 and 4 with 2.5 minutes of reference; Whisper large-v3 found both about equally clear. 2 was the owner's pick.
- **Learned spelling first, recording second.** Her English voice is fully hers, so a spelling the recogniser understands is preferred; a recording is hers in timbre only. The Ukrainian voice stays as the fallback, so nothing is ever left unsaid.
- **Background, after the line.** The check needs the models (about 10 s to load) and Whisper; doing it while speaking would delay every line. The job waits for the line's length, runs at low priority, and one job at a time (a lock); a second job leaves its words in the queue for the first.
- **Only inside English.** A mostly Ukrainian sentence is the Ukrainian voice's job; this is about names and terms dropped into English speech.
- **Words are keyed without stress marks, case or punctuation**, the same way in TypeScript and Python. Words joined by punctuation inside one Ukrainian stretch ("Оде́са, Полта́ва") are one entry, as the bilingual engine sees them.

## Risks

- The recogniser's rule for "understood" (the same first five letters) is lenient: «Амстередомі» counts as «Амстерда́мі».
- A misspelled word gets its own recording of the misspelling.
