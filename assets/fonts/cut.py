# Cuts the two fonts down to the characters the game uses.
#   python3 cut.py <folder with the downloaded fonts>
# Needs fonttools and brotli. Run it again after changing any text; the test in
# fonts.test.mjs says when that was forgotten. Sources and licences are in
# register.csv and in game/public/assets/fonts.txt, which ships with the game.
import re
import sys
from pathlib import Path
from fontTools import subset

here = Path(__file__).parent
game = here.parent.parent / 'game'
source = Path(sys.argv[1])
texts = [game / 'index.html', *sorted((game / 'src').glob('*.ts'))]
used = {c for path in texts for c in path.read_text('utf8') if ord(c) > 126}
used |= {chr(c) for c in range(32, 127)}
# Only what is painted on boards. Keep in step with `brushed` in fonts.ts.
brushed = set(re.search(r"brushed = '([^']+)'", (game / 'src/fonts.ts').read_text('utf8')).group(1))

for name, file, letters in [('print', 'CactusClassicalSerif-Regular.ttf', used), ('brush', 'LXGWWenKaiTC-Bold.ttf', brushed)]:
    options = subset.Options(flavor='woff2', layout_features=['kern', 'palt'], desubroutinize=True)
    font = subset.load_font(source / file, options)
    has = font.getBestCmap()
    missing = sorted(c for c in letters if ord(c) not in has)
    cutter = subset.Subsetter(options)
    cutter.populate(unicodes=[ord(c) for c in letters])
    cutter.subset(font)
    out = game / f'public/assets/{name}.woff2'
    subset.save_font(font, out, options)
    (here / f'{name}.txt').write_text(''.join(sorted(letters - set(missing))) + '\n', 'utf8')
    print(name, len(letters), 'characters', out.stat().st_size, 'bytes', 'missing:', ''.join(missing))
