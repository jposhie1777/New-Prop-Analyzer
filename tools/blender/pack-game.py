import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pack import pack
M = os.path.dirname(os.path.abspath(__file__)) + '/models/'; O = sys.argv[1]; os.makedirs(O, exist_ok=True)
SETS = {
    'Warrior': ['Idle', 'Idle_Weapon', 'Walk', 'Run', 'Run_Weapon', 'Sword_Attack', 'Sword_Attack2', 'RecieveHit', 'Death', 'PickUp', 'Roll'],
    'Wizard': ['Idle', 'Walk'], 'Cleric': ['Idle', 'Walk'], 'Ranger': ['Idle', 'Walk'],
    'Rogue': ['Idle', 'Walk', 'Run', 'Dagger_Attack', 'Dagger_Attack2', 'RecieveHit', 'Death'],
    'Monk': ['Idle', 'Walk', 'Run', 'Attack', 'Attack2', 'RecieveHit', 'Death'],
    'Wolf': ['Idle', 'Walk', 'Gallop', 'Attack', 'Idle_HitReact1', 'Death', 'Eating'],
    'Bull': ['Idle', 'Walk', 'Gallop', 'Attack_Headbutt', 'Idle_HitReact1', 'Death', 'Eating'],
    'Yeti': ['Idle', 'Walk', 'Run', 'Punch', 'Weapon', 'HitReact', 'Death'],
    'Hywirl': ['Flying_Idle', 'Fast_Flying', 'Headbutt', 'Punch', 'HitReact', 'Death'],
    'Orc_Skull': ['Idle', 'Walk', 'Run', 'Punch', 'Weapon', 'HitReact', 'Death'],
    'Horse': ['Idle', 'Eating', 'Idle_2'],
}
tot = 0
for k, keep in SETS.items():
    n = pack(M + k + '.gltf', O + '/' + k.lower() + '.glb', set(keep)); tot += n; print(f'{k:9} {n // 1024:5} KB')
print('total', tot // 1024, 'KB')
