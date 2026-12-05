#!/usr/bin/env python3
"""R15: turn tests/out/r15/*.json (tests/sim_r15.js) into tables (stdout, markdown) and PNG charts (screenshots/r15/)."""
import json, os, sys
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib import font_manager

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'tests', 'out', 'r15')
SHOT = os.path.join(ROOT, 'screenshots', 'r15')
os.makedirs(SHOT, exist_ok=True)
PRESETS = ['new', '3', '10', '30']
PNAME = {'new': '새 저장', '3': '3판', '10': '10판', '30': '30판(최대)'}
BOTS = ['stand', 'move', 'step', 'dodge']
BNAME = {'stand': '제자리', 'move': '이동만', 'step': '발놀림(대쉬 없음)', 'dodge': '회피(발놀림+대쉬)'}
COL = {'stand': '#257de0', 'move': '#f47230', 'step': '#6a4ce2', 'dodge': '#00b894'}   # categorical slots 1, 2, 7, 3
TXT, TXT2, GRID = '#191919', '#666666', '#e6e6e6'

# a Korean font for the charts, if one is installed
for f in ['/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'] + font_manager.findSystemFonts():
    n = os.path.basename(f).lower()
    if os.path.exists(f) and any(k in n for k in ('wqy-zenhei', 'nanum', 'notosanscjk', 'notosanskr', 'malgun')):
        font_manager.fontManager.addfont(f)
        plt.rcParams['font.family'] = font_manager.FontProperties(fname=f).get_name()
        break
plt.rcParams.update({'axes.edgecolor': GRID, 'axes.labelcolor': TXT2, 'xtick.color': TXT2, 'ytick.color': TXT2,
                     'axes.grid': True, 'grid.color': GRID, 'grid.linewidth': 0.8, 'axes.spines.top': False, 'axes.spines.right': False,
                     'axes.titlecolor': TXT, 'axes.titlesize': 12, 'font.size': 10})

D = {}
for p in PRESETS:
    for b in BOTS:
        fn = os.path.join(OUT, f'{p}_{b}.json')
        if os.path.exists(fn):
            D[(p, b)] = json.load(open(fn))

def pct(a, b): return 100.0 * a / b if b else float('nan')
def mean(xs): xs = [x for x in xs if x == x]; return sum(xs) / len(xs) if xs else float('nan')

def clear(p, b):
    r = D[(p, b)]['runs']; return pct(sum(1 for x in r if x['win']), len(r))

def wave_rows(p, b, waves=range(1, 13)):
    """per-wave averages over runs that fought that wave"""
    rows = []
    for w in waves:
        ws = [x['W'][str(w)] for x in D[(p, b)]['runs'] if str(w) in x['W'] and x['W'][str(w)]['t'] > 0]
        if not ws: rows.append(None); continue
        t = sum(x['t'] for x in ws); n = len(ws)
        rows.append(dict(
            n=n, t=t / n,
            dps=sum(x['out'] for x in ws) / t, swdps=sum(x['sw'] for x in ws) / t,
            share_sw=pct(sum(x['sw'] for x in ws), sum(x['out'] for x in ws)),
            share_slot=pct(sum(x['slot'] for x in ws), sum(x['out'] for x in ws)),
            unit=sum(x['hpSp'] for x in ws) / max(1, sum(x['nSp'] for x in ws)),
            hp=sum(x['hpSp'] for x in ws) / n,
            taken=sum(x['taken'] + x['sh'] for x in ws) / n,
            takenpm=sum(x['taken'] + x['sh'] for x in ws) / t * 60,
            ttk=sum(x['ttk'] for x in ws) / max(1, sum(x['kills'] for x in ws)),
            ttkF=sum(x['ttkF'] for x in ws) / max(1, sum(x['kills'] for x in ws)),
            pre=pct(sum(x['pre'] for x in ws), sum(x['pre'] + x['post'] for x in ws)),
            preA=pct(sum(x['preA'] for x in ws), sum(x['preA'] + x['postA'] for x in ws)),
        ))
    return rows

def f(x, d=0):
    if x is None or x != x: return '-'
    return f'{x:.{d}f}'

out = []
P = lambda s='': out.append(s)

# ---- 1. clear rate and control gap
P('### 표 1. 12웨이브 클리어율 (봇별, 각 200판)')
P('| 메타 단계 | 제자리 | 이동만 | 발놀림(대쉬 없음) | 회피(발놀림+대쉬) | 컨트롤 격차 (회피 − 제자리) | 발놀림 − 제자리 | 대쉬 몫 (회피 − 발놀림) |')
P('|---|---|---|---|---|---|---|---|')
for p in PRESETS:
    if not all((p, b) in D for b in BOTS): continue
    c = {b: clear(p, b) for b in BOTS}
    P(f"| {PNAME[p]} | {f(c['stand'])}% | {f(c['move'])}% | {f(c['step'])}% | {f(c['dodge'])}% | **{c['dodge'] - c['stand']:+.0f}%p** | {c['step'] - c['stand']:+.0f}%p | {c['dodge'] - c['step']:+.0f}%p |")
P()

# ---- 2. depth
P('### 표 2. 심층 최고 도달 (클리어 뒤 항상 돌파, 상한 15층)')
P('| 메타 단계 | 제자리 평균 | 이동만 평균 | 발놀림 평균 | 회피 평균 | 회피 상한(15층) 도달 비율 | 회피 중앙값 |')
P('|---|---|---|---|---|---|---|')
for p in PRESETS:
    if not all((p, b) in D for b in BOTS): continue
    dd = {b: [x['depth'] if x['win'] else 0 for x in D[(p, b)]['runs']] for b in BOTS}
    s = sorted(dd['dodge'])
    P(f"| {PNAME[p]} | {f(mean(dd['stand']), 1)} | {f(mean(dd['move']), 1)} | {f(mean(dd['step']), 1)} | {f(mean(dd['dodge']), 1)} | {f(pct(sum(1 for x in dd['dodge'] if x >= 15), len(s)))}% | {s[len(s) // 2]} |")
P('(클리어 못 한 판은 0층으로 셈. 1층 = 12웨이브 클리어 직후, 2층부터 심층)')
P()

# ---- 3. run length + damage taken
P('### 표 3. 판 길이와 받은 피해 (12웨이브까지)')
P('| 메타 단계 | 봇 | 클리어 판 평균 시간 | 클리어 시 남은 체력 | 웨이브 1~12 받은 피해 합 (분당) | 대쉬 수 / 판 | 빛 구역 안 전투 비율 |')
P('|---|---|---|---|---|---|---|')
for p in PRESETS:
    for b in BOTS:
        if (p, b) not in D: continue
        r = D[(p, b)]['runs']; wins = [x for x in r if x['win']]
        rows = [x for x in wave_rows(p, b) if x]
        tot = sum(x['taken'] for x in rows); tm = sum(x['t'] for x in rows)
        P(f"| {PNAME[p]} | {BNAME[b]} | {f(mean([x['clearT'] for x in wins]) / 60, 1)}분 | {f(mean([x['clearHp'] for x in wins]))}% | {f(tot)} ({f(tot / tm * 60 if tm else 0)}) | {f(mean([x['dashes'] for x in r]))} | {f(mean([x['light'] for x in r]) * 100)}% |")
P()

# ---- 4. per-wave tables
for p in PRESETS:
    for b in ('stand', 'dodge'):
        if (p, b) not in D: continue
        P(f'### 웨이브별 — {PNAME[p]} · {BNAME[b]} 봇')
        P('| 웨이브 | 표본 | 전투 시간(초) | 영웅 DPS | 검 DPS | 검 비중 | 슬롯 비중 | 적 1마리 체력 | 처치 시간(출현→처치) | 첫 타→처치 | 받은 피해 | 검 선타 비율 | 전체 선타 비율 |')
        P('|---|---|---|---|---|---|---|---|---|---|---|---|---|')
        for w, x in zip(range(1, 13), wave_rows(p, b)):
            if not x: continue
            P(f"| {w} | {x['n']} | {f(x['t'])} | {f(x['dps'])} | {f(x['swdps'], 1)} | {f(x['share_sw'])}% | {f(x['share_slot'])}% | {f(x['unit'])} | {f(x['ttk'], 1)} | {f(x['ttkF'], 1)} | {f(x['taken'])} | {f(x['pre'])}% | {f(x['preA'])}% |")
        P()

open(os.path.join(OUT, 'tables.md'), 'w').write('\n'.join(out))
print('\n'.join(out))

# ---- charts (390x844-friendly widths are not needed here: report charts, 2x)
def save(fig, name):
    fig.savefig(os.path.join(SHOT, name), dpi=200, bbox_inches='tight', facecolor='white'); plt.close(fig)

ps = [p for p in PRESETS if all((p, b) in D for b in BOTS)]
if ps:
    # 1. clear rate grouped bars
    fig, ax = plt.subplots(figsize=(7, 3.6))
    wdt = 0.2
    for i, b in enumerate(BOTS):
        xs = [k + (i - 1.5) * (wdt + 0.02) for k in range(len(ps))]
        ys = [clear(p, b) for p in ps]
        ax.bar(xs, ys, wdt, color=COL[b], label=BNAME[b], zorder=3)
        for x, y in zip(xs, ys): ax.text(x, y + 1.5, f'{y:.0f}', ha='center', va='bottom', fontsize=8, color=TXT)
    ax.set_xticks(range(len(ps))); ax.set_xticklabels([PNAME[p] for p in ps]); ax.set_ylim(0, 125); ax.set_ylabel('클리어율 %')
    ax.set_title('12웨이브 클리어율 — 발놀림만 있으면 10판부터 96~99%', loc='left')
    ax.legend(frameon=False, ncol=2, loc='upper left', fontsize=8); ax.grid(axis='x', visible=False)
    save(fig, '1_clear_rate_by_meta.png')

    # 2. damage taken per minute by wave: stand vs dodge, new and max
    fig, axs = plt.subplots(1, 2, figsize=(9, 3.4), sharey=True)
    for ax, p in zip(axs, [ps[0], ps[-1]]):
        for b in BOTS:
            rows = wave_rows(p, b)
            ax.plot([w for w, x in zip(range(1, 13), rows) if x], [x['takenpm'] for x in rows if x], color=COL[b], lw=2, marker='o', ms=4, label=BNAME[b])
        ax.set_title(f'{PNAME[p]}', loc='left'); ax.set_xlabel('웨이브'); ax.set_xticks(range(1, 13))
    axs[0].legend(frameon=False); axs[0].set_ylabel('분당 받은 피해')
    fig.suptitle('최대 메타에서는 1~11웨이브의 봇 차이가 거의 없고, 차이는 폭군(12웨이브)뿐', x=0.06, ha='left', fontsize=12, color=TXT)
    save(fig, '2_damage_taken_per_min.png')

    # 3. sword pre-contact hit ratio by wave and preset (dodge bot)
    fig, ax = plt.subplots(figsize=(7, 3.4))
    seq = ['#c6dbf7', '#86b3ec', '#3d84d6', '#1a4f8f']   # one hue, light -> dark = meta stage
    for p, c in zip(ps, seq[-len(ps):]):
        rows = wave_rows(p, 'stand')
        ax.plot([w for w, x in zip(range(1, 13), rows) if x], [x['pre'] for x in rows if x], color=c, lw=2, marker='o', ms=4, label=PNAME[p])
    ax.axhline(60, color=TXT2, lw=1, ls='--'); ax.text(1, 62, '목표 60%', va='bottom', fontsize=8, color=TXT2)
    ax.set_ylim(0, 100); ax.set_xticks(range(1, 13)); ax.set_xlabel('웨이브'); ax.set_ylabel('검 선타 비율 %')
    ax.set_title('제자리에서 적이 몸에 닿기 전에 검이 먼저 맞힌 비율', loc='left'); ax.legend(frameon=False, ncol=4, loc='lower right')
    save(fig, '3_sword_first_hit_ratio.png')

    # 4. kill time from spawn by wave and preset (dodge)
    fig, ax = plt.subplots(figsize=(7, 3.4))
    for p, c in zip(ps, seq[-len(ps):]):
        rows = wave_rows(p, 'dodge')
        ax.plot([w for w, x in zip(range(1, 13), rows) if x], [x['ttk'] for x in rows if x], color=c, lw=2, marker='o', ms=4, label=PNAME[p])
    ax.set_xticks(range(1, 13)); ax.set_xlabel('웨이브'); ax.set_ylabel('초'); ax.set_ylim(bottom=0)
    ax.set_title('적 1마리가 나와서 죽을 때까지 걸린 시간 (회피 봇)', loc='left'); ax.legend(frameon=False, ncol=4)
    save(fig, '4_time_to_kill.png')

    # 5. survival by depth (dodge bot): share of runs that reached depth d
    fig, ax = plt.subplots(figsize=(7, 3.4))
    for p, c in zip(ps, seq[-len(ps):]):
        r = D[(p, 'dodge')]['runs']
        ys = [pct(sum(1 for x in r if x['win'] and x['depth'] >= d), len(r)) for d in range(1, 16)]
        ax.plot(range(1, 16), ys, color=c, lw=2, marker='o', ms=4, label=PNAME[p])
    ax.set_xticks(range(1, 16)); ax.set_xlabel('층 (1층 = 12웨이브 클리어)'); ax.set_ylabel('도달한 판 %'); ax.set_ylim(0, 105)
    ax.set_title('심층 도달 비율 (회피 봇, 상한 15층) — 10판과 최대가 거의 같다', loc='left'); ax.legend(frameon=False, ncol=4)
    save(fig, '5_depth_survival.png')

    # 6. foe HP by depth (max meta, dodge): flat from depth 4
    agg = {}
    for x in D[(ps[-1], 'dodge')]['runs']:
        for k, w in x['W'].items():
            d = int(k[1:]) if k.startswith('d') else 1
            if d == 1 and int(k) < 8: continue   # depth 1 = waves 8-12, the same waves a depth plays
            a = agg.setdefault(d, [0, 0]); a[0] += w['hpSp']; a[1] += w['nSp']
    ds = sorted(agg)
    fig, ax = plt.subplots(figsize=(7, 3.2))
    ax.bar(ds, [agg[d][0] / max(1, agg[d][1]) for d in ds], 0.7, color='#3d84d6', zorder=3)
    ax.set_xticks(ds); ax.set_xlabel('층 (8~12웨이브 구간)'); ax.set_ylabel('적 1마리 평균 체력'); ax.grid(axis='x', visible=False)
    ax.set_title('적 체력은 4층에서 멈춘다 — 그 아래는 같은 난이도의 반복', loc='left')
    save(fig, '6_foe_hp_by_depth.png')
print('charts ->', SHOT)
