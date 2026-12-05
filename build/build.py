import sys, re, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
S = ROOT + '/game-src/'
url = 'SELF'
rd = lambda f: open(S + f, encoding='utf-8').read()
mods = ''.join(rd(f) for f in ['m0_core.js', 'm1_dice.js', 'm2_chars.js', 'm3_effects.js', 'm4_locations.js', 'm5_world.js', 'm6_ui.js', 'm7_app.js'])
mods = mods.replace("'__ARTIFACT_URL__'", repr(url))
for bad in [' ', ' ']:
    assert bad not in mods
shim = '<script src="/room.js"></script>\n' if url == 'SELF' else ''
html = f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Farkle: Tavern Dice</title>
{shim}<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Alegreya+Sans:wght@400;500;700&family=Cinzel:wght@600;700&family=Pirata+One&display=swap" rel="stylesheet">
<style>
{rd('style.css')}
</style>
</head>
<body>
{rd('body.html')}
<script>
(function(){{var b=document.getElementById('lbar'),w=5;var iv=setInterval(function(){{if(window.__booted){{clearInterval(iv);return;}}w=Math.min(14,w+.6);b.style.width=w+'%';}},200);
setTimeout(function(){{if(!window.__booted){{var e=document.getElementById('loadErr');e.textContent='The 3D engine is taking a long time to load. Check the connection and reload the page.';e.classList.remove('hid');}}}},30000);}})();
</script>
<script>
{rd('qr.js')}
</script>
<script>
{rd('logic.js')}
</script>
<script>
{rd('physics.js')}
</script>
<script>
{rd('audio.js')}
</script>
<script type="importmap">{{"imports":{{"three":"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/"}}}}</script>
<script type="module">
{mods}
</script>
</body>
</html>
'''
out = ROOT + '/public'
os.makedirs(out, exist_ok=True)
open(out + '/index.html', 'w', encoding='utf-8').write(html)
if url != 'SELF': open(out + '/module.mjs', 'w', encoding='utf-8').write(mods)
print('bytes', len(html.encode('utf-8')), 'lines', html.count('\n'))
