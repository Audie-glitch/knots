#!/bin/sh
set -eu
cd /workspace/builds/knots
./node_modules/.bin/vite build --base /knots/ --outDir dist-pages
cp -f public/favicon.svg dist-pages/favicon.svg
grep -q dist-pages .gitignore || printf '\ndist-pages\ntokens\n.wrangler\n' >> .gitignore
echo "pages base check:"
grep -E 'knots/assets|/assets' dist/index.html dist-pages/index.html
echo "favicon bytes:"
wc -c public/favicon.svg dist/favicon.svg dist-pages/favicon.svg
git init -b main
git -c user.name='Audie-glitch' -c user.email='Audie-glitch@users.noreply.github.com' add .
git -c user.name='Audie-glitch' -c user.email='Audie-glitch@users.noreply.github.com' status -sb
git -c user.name='Audie-glitch' -c user.email='Audie-glitch@users.noreply.github.com' commit -m "Initial public source for Knots."
export GH_TOKEN="$(sed -n '2p' /home/box/gh)"
gh api repos/Audie-glitch/knots --jq .html_url 2>/dev/null || gh repo create Audie-glitch/knots --public --source=. --remote=origin --description "Knots"
git remote remove origin 2>/dev/null || true
git remote add origin https://github.com/Audie-glitch/knots.git
printf '%s\n' '#!/bin/sh' 'case "$1" in' '  *Username*) echo x-access-token ;;' '  *Password*) sed -n "2p" /home/box/gh ;;' 'esac' > /tmp/gh-askpass.sh
chmod 700 /tmp/gh-askpass.sh
export GIT_ASKPASS=/tmp/gh-askpass.sh
export GIT_TERMINAL_PROMPT=0
git -c credential.helper= push -u origin main
rm -rf /tmp/knots-pages
mkdir -p /tmp/knots-pages
cp -a dist-pages/. /tmp/knots-pages/
cd /tmp/knots-pages
git init -b gh-pages
git -c user.name='Audie-glitch' -c user.email='Audie-glitch@users.noreply.github.com' add .
git -c user.name='Audie-glitch' -c user.email='Audie-glitch@users.noreply.github.com' commit -m "Knots GitHub Pages"
git remote add origin https://github.com/Audie-glitch/knots.git
git -c credential.helper= push -f origin gh-pages
gh api -X POST repos/Audie-glitch/knots/pages -f 'source[branch]=gh-pages' -f 'source[path]=/' || true
gh api repos/Audie-glitch/knots/pages --jq '{url:.html_url,status:.status}'
rm -f /tmp/gh-askpass.sh
echo DONE
