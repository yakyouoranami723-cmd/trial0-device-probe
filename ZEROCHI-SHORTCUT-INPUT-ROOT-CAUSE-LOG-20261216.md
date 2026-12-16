# Trial Zero Apple Shortcuts Input Root-Cause Log

Date: 2026-12-16
Branch: work/zerochi-apple-shortcuts-probe-20261216

## Finding

The PWA-side URL construction is already consistent with Apple's documented Shortcuts URL scheme:

`shortcuts://run-shortcut?name=...&input=text&text=...`

The probe source uses `URLSearchParams({ name, input: 'text', text: prompt })`, so the fixed question text is being placed in the URL's documented text-input parameter.

The likely fault is the shortcut's input-receive configuration. The user's screenshot showed the first input-receive block as 「指定なし から アプリ、その他18個を受け取る」 and its no-input behavior as 「続ける」. Apple's guide says accepted input types are controlled by the first input action; `Clear` turns all content types off. It also says that when the no-input behavior is `Continue`, a Magic Variable using the input will be empty. This matches the observed generic filler response much better than a model-quality failure.

## Correction made to candidate guide

- Added instruction to set the first input action to accept Text.
- Changed no-input behavior to Stop and Respond, so missing input becomes an explicit error rather than an empty prompt sent to the model.
- Removed the misleading instruction to test the final shortcut by pressing Play in the editor.
- Clarified that the shortcut must be launched from the PWA test page for caller-supplied text to exist.
- Added an optional temporary Show Result step before Use Model to visibly inspect Shortcut Input.

## Evidence

- PWA source `trial0-zerochi-apple-shortcuts-probe.html`: `buildShortcutUrl()` builds URL parameters `name`, `input=text`, and `text=prompt`.
- User's screenshot: input receive block displayed 「指定なし」 and no-input fallback displayed 「続ける」.
- Apple Support, “Limit the input for a shortcut on iPhone or iPad”: accepted types are set in the first input action; Clear turns all types off; Continue with an input Magic Variable can leave that variable empty.
- Apple Support, “Run a shortcut using a URL scheme”: documented format is `shortcuts://run-shortcut?name=[name]&input=[input]&text=[text]`; with `input=text`, the `text` parameter is passed as shortcut input.
- Apple Support, “Variable types used in Shortcuts”: Shortcut Input retrieves the input passed to the beginning of the shortcut.

## Current status

- Candidate guide correction committed to the isolated work branch.
- No production PWA, identity, cache, database, model, backup, or avatar code changed.
- No user data or personal memory is sent by this isolated probe.
- Next user action: in the first input-receive block, change accepted input from 「指定なし」 to Text and change the no-input fallback from Continue to Stop and Respond. Then run only from the PWA test page. Optionally insert Show Result before Use Model to confirm the exact received prompt.
- Do not assess Japanese model capability until input reception is visibly confirmed.
