"""Paint ability and talent icons with the OpenAI image API (low quality, 1024px), then shrink to 128px WebP."""
import json, os, sys, base64, io, urllib.request, concurrent.futures as cf
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out'); os.makedirs(OUT, exist_ok=True)
STYLE = ('Fantasy MMORPG ability icon, square, hand-painted digital art in the style of classic World of Warcraft spell icons, '
         'bold readable silhouette, dramatic lighting, rich saturated colors, the subject fills the whole square edge to edge, '
         'no text, no letters, no frame, no border, no UI, no watermark. Subject: ')
ICONS = {
    # trainable skills
    'strike': 'a heavy steel sword cleaving downward with a bright golden impact flash',
    'charge': 'a warrior in plate armor charging forward at full speed, dust and motion streaks behind, a bull-like fury',
    'shout': 'a war horn of bone and brass blowing a red sonic shockwave, battle banner behind',
    'rend': 'a jagged blade leaving three deep bleeding red gashes, blood droplets',
    'thunder': 'a warrior slamming the ground, a ring of crackling blue lightning bursting outward',
    'victory': 'a raised sword glowing with golden light above a fallen foe, victorious radiance',
    'shieldwall': 'a sturdy steel kite shield raised in defense, sparks deflecting off it',
    'hamstring': 'a blade slashing the back of a leg, a chain and shackle wrapping the ankle',
    'cleave': 'a huge axe swinging in a wide arc hitting two shadowy enemies at once',
    'demoshout': 'a roaring warrior face, dark purple fear waves washing over cowering enemies',
    'whirlwind': 'a warrior spinning with a greatsword inside a swirling vortex of steel and wind',
    'recklessness': 'a berserker eye burning with red fire, cracked glowing red war paint',
    # talent abilities
    'sweeping': 'two curved blades sweeping in a circular wind arc',
    'execute': 'an executioner axe coming down, a skull shadow, final blow',
    'bladestorm': 'a tornado made of whirling swords and blades',
    'mortal': 'a massive two-handed sword driving into a dark wound, a broken red healing cross shattering',
    'bloodthirst': 'a blood-soaked axe dripping crimson, a red heart glowing behind it',
    'deathwish': 'a grinning skull wreathed in red flames with a sword through it',
    'revenge': 'a shield bashing back with a spiked counter-strike, orange impact burst',
    'shieldslam': 'a shield slamming forward into an enemy, a blue shockwave and cracks',
    'laststand': 'a wounded warrior kneeling but rising with a glowing golden aura of life',
    'concussion': 'a warhammer striking a helmet, stars and a dazed shockwave ring',
    'wall': 'a gigantic glowing tower shield of light blocking a rain of arrows and fire',
    # passive talents
    'cruelty': 'a dagger point glinting with a red critical-hit star, a cruel sneer',
    'impstrike': 'a sword engraved with a glowing upward arrow rune, faster lighter blade',
    'deepwounds': 'a deep gaping wound with blood flowing over steel',
    'twohand': 'a massive two-handed greataxe held in two gauntleted fists',
    'imprend': 'serrated bleeding blade with dripping red ichor and sharpened edges',
    'impale': 'a spear piercing through a target, a red critical starburst',
    'weaponmastery': 'crossed sword, axe and mace arranged as a crest, glowing gold edges',
    'unbridled': 'a clenched fist bursting with red rage energy and veins',
    'boomingvoice': 'a horn bellowing huge golden sound waves across a battlefield',
    'enrage': 'a snarling furious beast face with glowing red eyes and steam',
    'bloodcraze': 'swirling red blood droplets forming a healing spiral around a fist',
    'flurry': 'a rapid flurry of three blurred sword strikes, speed lines, yellow sparks',
    'rampage': 'a muscular arm flexing, the ground cracking, red aura of strength',
    'toughness': 'thick interlocking plate armor and chainmail, riveted steel',
    'shieldspec': 'a shield emblazoned with a golden lion crest, polished and gleaming',
    'anticipation': 'a nimble boot sidestepping a sword thrust, blur of motion',
    'impthunder': 'a thunderbolt striking an anvil, crackling blue energy',
    'vitality': 'a glowing heart inside a steel breastplate, green life energy',
    'defiance': 'a battered shield with a defiant red banner, standing firm against a storm',
    'impblock': 'a shield with a glowing blue barrier dome around it',
    'shieldmastery': 'a shield with layered golden rims and gems, master crafted',
    'battletrance': 'a warrior in a trance, eyes glowing white, twin axes crossed, orange battle aura',
    'frenzy': 'an inferno of red and orange flames shaped like a roaring warrior head, endless fury',
    'intimidate': 'a terrifying roaring warrior with glowing eyes, enemies fleeing in fear, dark purple fear shockwave',
    'bag': 'a sturdy leather adventurer backpack with buckles and a rolled blanket, softly lit, on a plain calm dark background with a gentle vignette, no busy background',
    'taunt': 'a defiant warrior pointing a sword at a snarling monster, glowing red target mark above the monster, challenging shout',
    'sunder': 'a heavy axe splitting a steel breastplate, armor cracking apart with sparks and shards',
    'shieldbash': 'a spiked shield smashing forward with a blue armor aura glowing around the warrior',
    'chalshout': 'a warrior bellowing a golden challenge, a ring of enemies all turning toward him, red target marks',
    'overpower': 'a lightning-fast sword thrust piercing through a block, a bright yellow critical flash',
    'smash': 'a colossal two-handed hammer crushing down, the ground and armor shattering in a red shockwave',
    'leap': 'a warrior leaping high through the air with a greatsword, about to slam down, dust cloud below',
    'ragingblow': 'two axes striking in a furious cross, red rage energy trailing behind',
    'onslaught': 'a blurred flurry of four savage axe strikes, red streaks of fury',
    'enragedregen': 'a roaring warrior with a glowing red-green aura of regenerating life, wounds closing',
    # items on the bar
    'potion': 'a single glass flask of red healing potion with a cork, softly lit, on a plain calm dark brown leather background with a gentle vignette, no flames, no swirls, no busy background',
    'bread': 'a single round loaf of honey-glazed bread with a little honey, softly lit, on a plain calm dark brown wooden background with a gentle vignette, no glow, no rays, no busy background',
}

def gen(key):
    path = os.path.join(OUT, key + '.webp')
    if os.path.exists(path): return key, 'cached'
    body = {'model': 'gpt-image-2.6-sunburst', 'prompt': STYLE + ICONS[key], 'size': '1024x1024', 'quality': 'low', 'n': 1}
    req = urllib.request.Request('https://api.openai.com/v1/images/generations', data=json.dumps(body).encode(),
                                 headers={'Authorization': 'Bearer proxy-injected', 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=240) as r: d = json.load(r)
    except urllib.error.HTTPError as e: return key, f'HTTP {e.code}: {e.read()[:300]}'
    im = Image.open(io.BytesIO(base64.b64decode(d['data'][0]['b64_json']))).convert('RGB')
    w, h = im.size; c = int(min(w, h) * 0.04); im = im.crop((c, c, w - c, h - c))  # trim any soft edge
    im.resize((128, 128), Image.LANCZOS).save(path, 'WEBP', quality=88)
    return key, 'ok'

if __name__ == '__main__':
    keys = sys.argv[1:] or list(ICONS)
    with cf.ThreadPoolExecutor(4) as ex:
        for k, st in ex.map(gen, keys): print(k, st, flush=True)
