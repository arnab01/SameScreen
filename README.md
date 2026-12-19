# SameScreen

Finds movies and shows that friends in different countries can stream together.

A watch party only works if everyone can open the same title on the same service. SameScreen compares each person's country and subscriptions and shows what works for all of them.

**Live site:** add your link here

## Features
- Check any movie or show for the whole group
- Find popular titles that work for everyone
- See which services carry a title in each country
- Share your group with a link, no account needed

## Built with
- HTML, CSS and JavaScript, with no framework
- One Vercel serverless function that hides the API key, limits what can be requested and caches answers for a day
- TMDB API, with streaming data by JustWatch

## Put it online
1. Upload these files to a new GitHub repository.
2. In Vercel, import that repository.
3. Add an environment variable named `TMDB_KEY` with your TMDB key, then deploy.
4. Never commit the key to GitHub.

Without a key the site shows made-up sample titles.
TMDB also asks for its logo in your credits. Download an approved one from their site and add it to the footer.
