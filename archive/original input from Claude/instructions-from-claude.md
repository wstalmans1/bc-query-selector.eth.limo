# Instructions from Claude

Since you're already working with React in your DApp stack, the simplest path is to drop it into a Vite + React project.

## Quick setup

```bash
npm create vite@latest query-selector -- --template react
cd query-selector
npm install
```

Then replace the contents of `src/App.jsx` with the component code from the artifact.

Remove the Google Fonts `<link>` tag from the component and add it to `index.html` instead (inside `<head>`).

Also strip out the CSS variable definitions from the root `<div>` style and move them into your global CSS, adapting them to your app's theme.

Run `npm run dev` and it works as-is.

## Deployment

`npm run build` produces a static `dist/` folder you can drop onto any static host. Given your jurisdiction preferences, options mentioned were:

- Infomaniak's free static hosting (Swiss)
- Vercel or Netlify (convenient but US-based)
- serving from the same infrastructure as your DApp

## Standalone page note

If you want it as a standalone page rather than embedded in a larger app, it's already self-contained — single component, no external state, no API calls.

You could also export it as a static HTML file by building and inlining everything, though Vite's default output is already minimal enough that the distinction barely matters.

## Existing DApp integration

To integrate into an existing DApp instead, copy the component file into your project's components folder, import it, and render it on a route.

It has no dependencies beyond React itself.

## Production adjustment

The CSS variables (colors, fonts) should be adapted to match your DApp's design system rather than using hardcoded values.

The component already uses `var()` references in several places, so wiring it into a shared theme is straightforward.
