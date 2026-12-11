# javierhelicon

javierhelicon is a scraper for javierhelicon.

## Build

```sh
npm run setup        # once, after cloning: installs the dependencies
npm run preview      # opens the app in a window on the PC
npm run dev          # same, and restarts on every save under app/
npm run build:app    # builds the PS5 app into ps5-react/dist/PPSA98520
npm run build        # also builds fdlps.exfat and update.zip (asks for sudo to mount the image)
```

## Release

```sh
npm run release                        # builds, sets everything to 777 and creates PPSA98520.zip
npm run release -- --ip 192.168.1.90   # also deploys it over FTP to /data/homebrew/PPSA98520
```

Options: `--port` (FTP, 2121 by default) and `--skip-build` to pack what is already in `ps5-react/dist`.
The zip holds the `PPSA98520/` folder with every file at 777. The script only prints the
`gh release create` command; publishing the release is a manual step.

## Updates

The app queries this repository's `releases/latest` and compares its tag with `VERSION` in `app/version.js`.
If the tag is newer, it downloads the **`PPSA98520.zip`** asset (always that name, no version in it). To publish
an update, raise `VERSION` and create a release with a higher tag (`v1.0.1`) that carries that zip.
Updating from the release only applies to a folder install, not to the exFAT image.
