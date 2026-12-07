/* ================================================================
   R28 lines: outside the run — the keeper's bubble (.kbub) on the 출정 tab, the result screen, the tyrant's choice and
   the 영웅 tab; plus the class record line in a run. Only on a save that has rescued the keeper once (MS.keeper).
   campSay(key, v, where) is the one way in: sitReady -> lnPick -> lnHeard (the line goes into the 동료 어록). No compSay:
   there is no keeper on the field out here, the bubble is part of the page. Not clickable, one line, ≤ 24 characters.
   ================================================================ */
function mvMeta(o) { const m = { c: 'meta', cls: 'M', prio: 1, cd: 0, since: 28 }; for (const k in o) m[k] = o[k]; return m; }

// ---- 1) the 출정 tab, on entry (priority: unlock > reward > gear > away > lose > win > quest > hello)
sitAdd('camp_unlock', mvMeta({ tok: ['{m}'] }),
  '{m}이 열렸어!|새 기능이야, {m}|{m}, 드디어 열렸네|오, {m}이 생겼어|{m}이 문을 열었어|기다리던 {m}이야|{m}, 한번 구경해 봐|{m}이 해금됐어, 축하해|새로 열린 {m}이 있어|{m}, 우리가 해냈어|반가운 소식, {m}이야|{m}이 너를 기다려|쌓은 만큼 열렸어, {m}|{m}, 궁금하지 않아?|짜잔, {m}이 열렸어|{m}이 새로 생겼어|노력의 결과야, {m}|{m}, 천천히 둘러봐|여기에 {m}이 생겼어|{m} 해금, 기분 좋다');
sitAdd('camp_reward', mvMeta({ tok: ['{n}'] }),
  '받을 보상이 {n}개 있어|임무 보상 {n}개가 기다려|보상 {n}개, 받으러 가자|챙길 게 {n}개나 있어|보상함에 {n}개 쌓였어|{n}개 보상, 잊지 마|임무 탭에 보상 {n}개야|받아 갈 보상 {n}개야|보상이 {n}개, 반짝반짝|{n}개나 모였어, 받아 가|오늘 보상 {n}개 남았어|보상 {n}개가 손짓해|수고했어, 보상 {n}개야|{n}개 보상이 너를 기다려|놓치지 마, 보상 {n}개|보상 {n}개, 챙겨 두자|받을 몫이 {n}개야|보상 {n}개, 네 거야|임무 끝낸 보상 {n}개야|{n}개 보상, 언제든 받아');
sitAdd('camp_gear', mvMeta({ tok: ['{n}'] }),
  '가방에 새 장비 {n}개야|지난 판 장비 {n}개, 볼래?|새로 들어온 장비 {n}개야|장비 {n}개 가져왔어|가방이 {n}개 무거워졌어|새 장비 {n}개, 영웅 탭에 있어|전리품 {n}개, 구경하자|장비 {n}개가 기다려|{n}개 새 장비, 입어 볼래?|챙겨 온 장비 {n}개야|새 장비 {n}개, 반짝여|가방 속에 {n}개 새로 왔어|장비 {n}개 넣어 뒀어|지난번 수확은 장비 {n}개|{n}개 장비, 골라 입자|새 짐이 {n}개야|장비 {n}개 들어왔어, 축하해|가방 확인해, 새 장비 {n}개|지난 길에서 {n}개 건졌어|장비 {n}개, 하나씩 보자');
sitAdd('camp_away', mvMeta({ tok: ['{n}'] }),
  '화로가 광석 {n}개 녹였어|쉬는 동안 광석 {n}개야|광석 {n}개 제련 끝났어|화로가 일했어, 광석 {n}개|다녀왔어? 광석 {n}개 있어|없는 사이 광석 {n}개 모였어|광석 {n}개, 화로 덕분이야|화롯불 지켰어, 광석 {n}개|광석 {n}개가 식어 가|반가워, 광석 {n}개 챙겨|기다리는 동안 광석 {n}개|광석 {n}개 쌓아 뒀어|화로가 쉬지 않았어, {n}개|돌아왔구나, 광석 {n}개야|광석 {n}개, 받아 가|화로 앞에 광석 {n}개야|쉬고 와도 돼, 광석 {n}개|광석 {n}개 녹여 놨어|오랜만이야, 광석 {n}개|따끈한 광석 {n}개야');
sitAdd('camp_lose', mvMeta({ tok: ['{n}'] }),
  '오늘 {n}번 쓰러졌네, 쉬어도 돼|{n}번 넘어졌어도 괜찮아|연달아 {n}번, 숨 좀 돌리자|{n}번 쓰러졌지, 고생했어|힘든 날이야, {n}번이나|{n}번 넘어진 만큼 배웠어|오늘 {n}번, 차 한잔할까|{n}번 쓰러졌어, 장비 볼래?|괜찮아, {n}번은 아무것도 아냐|{n}번째 넘어짐, 쉬어 가자|{n}번이나 일어났잖아|{n}번 졌어도 넌 멋져|오늘은 {n}번, 등불은 그대로야|{n}번 쓰러져도 내가 있어|잠깐 쉬자, {n}번 연속이야|{n}번… 심연이 심술났나 봐|쓰러진 {n}번, 다 기억해 둘게|{n}번 넘어지면 쉬어야지|오늘 {n}번, 무리하지 마|{n}번이면 충분해, 숨 돌려');
sitAdd('camp_win', mvMeta({ tok: ['{n}'] }),
  '{n}번 연속 귀환이야!|연속 {n}번, 흐름 좋다|{n}번째 무사 귀환, 대단해|계속 돌아오네, {n}번 연속|{n}번 연속, 감이 왔구나|귀환 {n}연속, 자랑스러워|{n}번이나 무사히 왔어|연달아 {n}번, 손이 풀렸네|{n}번 연속 귀환, 최고야|또 돌아왔어, {n}번째야|{n}번 연속, 운이 아니야|무사 귀환 {n}번, 고마워|{n}번 연속, 실력이야|연속 귀환 {n}번, 축하해|{n}번 내리 돌아왔네|{n}번째 귀환, 반가워|쉬어 가도 {n}연속은 그대로야|{n}번 연속, 노래하고 싶어|꼬박 {n}번, 다 돌아왔어|{n}연속 귀환, 등불이 밝아');
sitAdd('camp_quest', mvMeta({ tok: ['{n}'] }),
  '오늘 임무 {n}개 남았어|임무 {n}개가 기다려|남은 임무 {n}개야|임무 {n}개, 천천히 하자|오늘 할 일 {n}개야|임무판에 {n}개 남았어|임무 {n}개, 같이 해 보자|아직 {n}개 남았네|임무 {n}개, 서두르지 마|할 일이 {n}개, 하나씩|남은 임무가 {n}개야|오늘 몫은 {n}개 남았어|임무 {n}개, 할 수 있어|{n}개만 더 하면 돼|임무 {n}개, 메모해 뒀어|남은 건 임무 {n}개|임무 {n}개가 손짓해|오늘의 임무 {n}개야|{n}개 남았어, 쉬엄쉬엄|임무 {n}개, 무리는 말고');
sitAdd('camp_hello', mvMeta({}),
  '어서 와, 기다렸어|등불 켜 뒀어|오늘은 어떤 하루였어?|왔구나, 반가워|쉬었다 가도 돼|화로가 따뜻해|여기 있으면 안전해|천천히 준비하자|무슨 생각 해?|같이 있으니 좋다|등불 심지 갈았어|칼 좀 닦아 둘까?|오늘도 와 줬네|심연은 기다려 줄 거야|차 한잔 끓였어|어디 아픈 데 없지?|조용하고 좋다|네 발소리 반가워|별이 잘 보이는 밤이야|서두를 것 없어');

// ---- 2) the result screen: one line under the title (bag_full > newrec > nem > loot > extract > what felled you)
sitAdd('res_newrec', mvMeta({ tok: ['{n}'] }),
  '신기록이야, {n}웨이브!|{n}웨이브, 최고 기록 경신|우리 최고가 {n}웨이브가 됐어|{n}웨이브까지 갔어, 대단해|새 기록, {n}웨이브야|{n}웨이브! 기록이 바뀌었어|축하해, 최고 {n}웨이브|기록 깼다, {n}웨이브|{n}웨이브, 처음 가 본 곳이야|최고 기록 {n}웨이브, 멋져|{n}웨이브 신기록, 자랑해도 돼|이번엔 {n}웨이브까지야|새 최고는 {n}웨이브|{n}웨이브, 역사가 바뀌었어|기록 경신! {n}웨이브야|{n}웨이브라니, 믿기지 않아|{n}웨이브, 새 깃발을 꽂자|최고 {n}웨이브, 고생했어|{n}웨이브 돌파, 기록이야|신기록 {n}웨이브, 등불이 춤춰');
sitAdd('res_nem', mvMeta({ tok: ['{m}'] }),
  '{m}, 다음엔 꼭 갚아 주자|{m}이 우릴 기억할 거야|{m}… 이름 외워 뒀어|{m}에게 당했어, 분해|{m}, 쉽지 않은 상대야|다음엔 {m}을 넘자|{m}, 두고 보자|{m}이 웃고 있겠지|{m}의 얼굴 잊지 마|{m}, 숙적 명단에 올렸어|복수할 상대, {m}이야|{m}을 쓰러뜨릴 날이 와|{m}, 천천히 준비하자|{m}이 남았어, 괜찮아|언젠간 {m}을 넘을 거야|{m}, 이번 판은 네 승리야|{m}의 약점을 찾아보자|{m}이 기다린대, 서두르진 말자|{m}, 다음 만남엔 달라|{m}이 이름을 새겼어');
sitAdd('res_loot', mvMeta({ tok: ['{g}'] }),
  '{g} 장비를 건졌어!|이번 판 최고는 {g}이야|{g} 등급, 가방에 넣었어|{g} 장비라니, 운이 좋았어|가방 속에 {g}이 빛나|{g} 하나 챙겨 왔어|최고 수확은 {g} 장비야|{g}이 우릴 따라왔어|{g} 장비, 영웅 탭에 있어|오늘의 보물은 {g}이야|{g} 등급을 들고 왔어|{g} 장비, 잘 가져왔다|{g}이 하나 생겼어|{g} 장비, 고생한 보람 있네|반짝이는 {g} 장비야|{g} 득템, 기분 최고|이번 판 수확, {g} 장비|{g}을 손에 넣었어|{g} 장비 하나면 충분해|가방이 {g}으로 빛나');
sitAdd('res_extract', mvMeta({ tok: ['{n}'], vx: { n: '999.9만' } }),
  '무사히 왔어, 영혼 {n}|영혼 {n} 챙겨서 귀환|귀환 성공, 영혼 {n}|영혼 {n}, 다 지켰어|잘 돌아왔어, 영혼 {n}|영혼 {n} 들고 무사 귀환|돌아와서 다행이야, {n}|영혼 {n}, 수고했어|귀환! 영혼 {n} 확보|등불에 영혼 {n}, 담아 왔어|안전하게 영혼 {n}|영혼 {n}, 잃지 않았어|영혼 {n}, 알차다|무사 귀환, 영혼 {n} 남겼어|잘 판단했어, 영혼 {n}|영혼 {n}, 오늘 몫이야|귀환 완료, 영혼 {n}|영혼 {n} 모아 왔어|집이다, 영혼 {n}|영혼 {n}, 잘 지켰다');
sitAdd('res_boss', mvMeta({ tok: ['{n}'] }),
  '폭군에게 졌어, {n}웨이브야|{n}웨이브, 폭군이 강했어|폭군 앞에서 멈췄어, {n}웨이브|{n}웨이브까지 왔어, 폭군 탓이야|폭군이 막아섰어, {n}웨이브|{n}웨이브, 폭군은 다음에 잡자|폭군 손에 쓰러졌어, {n}웨이브|{n}웨이브, 폭군 패턴 기억해|그 폭군, {n}웨이브에서 만났지|{n}웨이브, 폭군이 한 수 위였어|폭군과 싸운 {n}웨이브, 멋졌어|{n}웨이브, 폭군이 거셌어|폭군에게 {n}웨이브에서 졌어|{n}웨이브, 폭군 얼굴 잊지 마|폭군이 이겼어, {n}웨이브까지|{n}웨이브, 폭군 공격은 크게 피해|폭군 앞 {n}웨이브, 아쉬워|{n}웨이브, 폭군이 너무 셌어|폭군한테 당했어, {n}웨이브|{n}웨이브, 폭군도 지쳤을 거야');
sitAdd('res_elite', mvMeta({ tok: ['{n}'] }),
  '정예에게 졌어, {n}웨이브야|{n}웨이브, 정예가 매서웠어|정예가 길을 막았어, {n}웨이브|{n}웨이브, 정예는 조심하자|정예 하나가 문제였어, {n}웨이브|{n}웨이브, 정예의 힘이 셌어|정예한테 당했어, {n}웨이브|{n}웨이브까지, 정예가 막았지|정예를 만난 {n}웨이브였어|{n}웨이브, 정예는 거리를 두자|정예가 이겼어, {n}웨이브|{n}웨이브, 정예 공격이 아팠어|정예 앞에서 멈춘 {n}웨이브|{n}웨이브, 다음엔 정예부터 잡자|정예에게 쓰러졌어, {n}웨이브|{n}웨이브, 정예 움직임을 기억해|그 정예, {n}웨이브에 있었지|{n}웨이브, 정예가 한발 빨랐어|정예 손에 {n}웨이브에서 끝|{n}웨이브, 정예도 상처 입었어');
sitAdd('res_ranged', mvMeta({ tok: ['{n}'] }),
  '원거리 공격에 졌어, {n}웨이브|{n}웨이브, 멀리서 맞았어|멀리서 쏘는 적이 문제였어, {n}|{n}웨이브, 사수를 먼저 잡자|먼 데서 날아왔어, {n}웨이브|{n}웨이브, 탄을 피하며 가자|원거리 적에게 당했어, {n}웨이브|{n}웨이브, 쏘는 놈이 얄미웠어|멀리서 날아든 공격, {n}웨이브|{n}웨이브, 거리를 좁히자|원거리에 쓰러졌어, {n}웨이브|{n}웨이브, 날아오는 걸 조심해|쏘는 적이 이겼어, {n}웨이브|{n}웨이브, 대시로 파고들자|멀리서 맞은 {n}웨이브였어|{n}웨이브, 원거리부터 정리하자|날아온 탄에 {n}웨이브에서 끝|{n}웨이브, 숨은 사수가 있었어|원거리 적 손에 {n}웨이브|{n}웨이브, 다음엔 먼저 다가가');
sitAdd('res_mob', mvMeta({ tok: ['{n}'] }),
  '무리에 휩쓸렸어, {n}웨이브|{n}웨이브, 적이 너무 많았어|떼로 몰려왔어, {n}웨이브|{n}웨이브, 포위당했지|수가 너무 많았어, {n}웨이브|{n}웨이브, 무리를 흩뜨리자|적 무리에 갇혔어, {n}웨이브|{n}웨이브, 벽을 등지지 말자|우르르 몰려와서 {n}웨이브|{n}웨이브, 떼거리가 거셌어|무리에게 졌어, {n}웨이브|{n}웨이브, 빈틈으로 빠져나가자|사방이 적이었어, {n}웨이브|{n}웨이브, 스핀으로 쓸어 버리자|몰려든 적에 {n}웨이브에서 끝|{n}웨이브, 숫자에 밀렸어|떼 지어 덤볐어, {n}웨이브|{n}웨이브, 둘러싸이기 전에 대시|무리가 이겼어, {n}웨이브|{n}웨이브, 다음엔 넓게 움직이자');
sitAdd('bag_full', mvMeta({ tok: ['{n}'] }),
  '가방이 꽉 차서 {n}개 녹였어|자리가 없어서 {n}개 분해했어|가방 가득, 약한 {n}개 녹였어|{n}개는 강화석이 됐어|가방이 넘쳐서 {n}개 정리했어|약한 장비 {n}개 분해했어|꽉 찼어, {n}개는 강화석으로|{n}개 자동 분해, 가방 좀 보자|가방이 터질 뻔, {n}개 녹였어|자리 만들려고 {n}개 분해|{n}개는 아쉽지만 녹였어|가방 좀 비우자, {n}개 녹였어|넘친 {n}개는 강화석으로|가방이 무거워, {n}개 분해했어|약한 {n}개, 강화석으로 바꿨어|꽉 찬 가방, {n}개 녹였어|{n}개 분해했어, 잠금은 안전해|가방 한도 넘어서 {n}개 녹였어|{n}개 녹였어, 착용한 건 그대로야|자리가 부족해 {n}개 분해했어');

// ---- 3) the tyrant's choice ({p} = the HP the screen shows)
sitAdd('decide_low', mvMeta({ tok: ['{p}'] }),
  '체력 {p}%야, 돌아가도 돼|{p}%면 귀환도 괜찮아|체력 {p}%, 무리하지 마|{p}% 남았어, 신중하게|지금 체력 {p}%야|{p}%로 더 내려가면 위험해|체력 {p}%, 네 판단을 믿어|{p}%야, 영혼 지키는 것도 실력|체력 {p}%, 천천히 골라|{p}% 남았어, 쉬어도 돼|체력 {p}%, 숨부터 고르자|{p}%면 아슬아슬해|체력이 {p}%야, 조심해|{p}%, 돌아가는 것도 용기야|남은 체력 {p}%, 어떻게 할래?|{p}%야, 어느 쪽이든 함께야|체력 {p}%, 무리는 금물|{p}%, 귀환해도 아무도 안 탓해|체력 {p}%, 심연은 기다려 줘|{p}%, 네가 정해');
sitAdd('decide_high', mvMeta({ tok: ['{p}'] }),
  '체력 {p}%야, 아직 여유 있어|{p}%면 더 갈 수 있겠어|체력 {p}%, 컨디션 좋다|{p}% 남았어, 네 마음대로|체력 {p}%, 든든하다|{p}%야, 어느 쪽이든 좋아|체력 {p}%, 기세가 살아 있어|{p}%, 어디로 가든 따라갈게|체력 {p}%, 숨은 고르고 가자|{p}% 남았어, 잘 버텼어|체력 {p}%, 선택은 네 몫이야|{p}%면 넉넉해|체력 {p}%야, 멀쩡하네|{p}%, 폭군을 이긴 몸이야|남은 체력 {p}%, 대단해|{p}%야, 귀환해도 충분해|체력 {p}%, 팔팔하다|{p}%, 손이 아직 뜨겁지?|체력 {p}%, 고르기 어렵네|{p}%, 어떤 길이든 함께야');

// ---- 4) the 영웅 tab: enhance (ok · ok at +10 and up · fail · down), a skill up, a skill into a slot
sitAdd('enh_ok', mvMeta({ tok: ['{n}'] }),
  '강화 성공, {n}단계야!|{n}단계 됐어, 반짝반짝|성공! 이제 {n}단계|망치질이 통했어, {n}단계|{n}단계로 올랐어|좋아, {n}단계야|강화 {n}단계, 손맛 좋다|{n}단계, 날이 섰어|한 단계 올라 {n}단계야|성공했어, {n}단계!|불꽃이 튀었어, {n}단계|{n}단계, 더 단단해졌어|강화 성공, 이제 {n}단계|{n}단계, 운이 따랐네|쨍! {n}단계야|{n}단계 달성, 축하해|모루가 노래해, {n}단계|{n}단계, 빛이 더 나|이번엔 붙었어, {n}단계|{n}단계, 잘 키웠다');
sitAdd('enh_big', mvMeta({ tok: ['{n}'] }),
  '{n}단계 성공! 대장장이도 놀라|와, {n}단계라니!|{n}단계, 이건 전설급이야|손이 떨렸어, {n}단계 성공|고강화 성공, {n}단계야|{n}단계! 소리 질러도 돼|이 높이에서 성공, {n}단계|{n}단계, 모루가 갈라질 뻔|대박, {n}단계 붙었어|{n}단계, 숨 참고 봤어|심장 떨어지는 줄, {n}단계|{n}단계 달성, 역사에 남겨|위험한 강화였는데 {n}단계!|{n}단계, 불꽃이 하늘까지|해냈어, {n}단계야|{n}단계, 아무나 못 해|이건 기적이야, {n}단계|{n}단계, 눈부셔서 못 보겠어|높은 곳에서 또 성공, {n}단계|{n}단계, 오늘 운 다 썼다');
sitAdd('enh_fail', mvMeta({}),
  '아깝다, 단계는 그대로야|실패했지만 잃은 건 없어|망치가 미끄러졌네|괜찮아, 다음엔 붙을 거야|불꽃만 튀었어|아쉽다, 그래도 그대로야|실패, 운이 잠깐 쉬었나 봐|이번엔 안 붙었네|쇠가 고집을 부려|단계 유지, 다행이야|다시 하면 돼, 괜찮아|아, 아깝다|모루가 투덜거리네|실패해도 떨어지진 않았어|숨 한번 쉬고 다시|쇳소리가 둔했어|실패야, 재료만 날아갔네|이럴 때도 있지|안 붙었어, 그래도 멀쩡해|운이 다음을 기다리래');
sitAdd('enh_down', mvMeta({ tok: ['{n}'] }),
  '아이고, {n}단계로 내려갔어|하락이야, 이제 {n}단계|{n}단계로 떨어졌네, 미안|아프다, {n}단계로 하락|실패하고 {n}단계로 내려갔어|{n}단계, 다시 올리면 돼|높은 단계는 무섭네, {n}단계|한 칸 내려가 {n}단계야|{n}단계로 미끄러졌어|아쉽다, {n}단계가 됐어|하락했어, {n}단계부터 다시|{n}단계, 마음 아프다|쇠가 버텼어, {n}단계로|{n}단계야, 숨 좀 돌리자|떨어졌지만 {n}단계는 지켰어|으악, {n}단계로 하락|{n}단계, 운이 삐졌나 봐|다시 {n}단계부터야|{n}단계로 내려앉았어|괜찮아, {n}단계도 강해');
sitAdd('sk_up', mvMeta({ tok: ['{n}'] }),
  '스킬 {n}단계 달성!|{n}단계가 됐어, 더 강해|책을 다 읽었구나, {n}단계|스킬이 {n}단계로 올랐어|좋아, {n}단계 스킬이야|{n}단계, 기술이 몸에 붙었어|수련 성공, {n}단계야|{n}단계 축하해|스킬 {n}단계, 반짝여|익숙해졌네, {n}단계|{n}단계, 쓰는 날이 기대돼|한 단계 더, {n}단계|{n}단계로 성장했어|기술이 깊어졌어, {n}단계|스킬 {n}단계, 대단해|{n}단계, 손끝이 기억해|공부한 보람, {n}단계|{n}단계, 더 자주 빛나겠다|스킬 {n}단계, 잘했어|{n}단계까지 왔구나');
sitAdd('sk_slot', mvMeta({ tok: ['{n}'] }),
  '{n}번 칸에 넣었어|스킬을 {n}번 칸에 꽂았어|{n}번 칸, 잘 어울려|{n}번 자리에 들어갔어|좋아, {n}번 칸 채웠어|{n}번 칸이 반짝여|스킬 {n}번 칸 장착 완료|{n}번에 자리 잡았어|{n}번 칸, 든든하다|이 기술, {n}번 칸이야|{n}번 칸에 쏙 들어갔네|{n}번 칸 준비 끝|스킬이 {n}번 칸에 앉았어|{n}번 칸, 좋은 선택이야|{n}번에 끼웠어, 딱 맞아|{n}번 칸이 살아났어|{n}번 자리, 잘 골랐어|{n}번 칸에 새 기술이야|스킬 {n}번 칸, 완성|{n}번 칸, 이제 함께해');

// ---- 5) a class record broken in a run (news, once a run; spoken by voxUpdate below the overall record)
sitAdd('rec_class', mvMeta({ tok: ['{c}', '{n}'], cls: 'N', prio: 2, cap: 1 }),
  '{c} 최고 기록, {n}웨이브!|{c}로 {n}웨이브, 신기록이야|{c}의 기록 경신, {n}웨이브|{n}웨이브, {c} 최고야|{c}로는 처음이야, {n}웨이브|{c} 신기록, {n}웨이브 돌파|{n}웨이브, {c} 기록 깼어|{c}의 새 최고, {n}웨이브|{c}답다, {n}웨이브 신기록|{n}웨이브! {c}로는 최고야|{c} 기록 갱신, {n}웨이브|{c}로 {n}웨이브까지 왔어|{n}웨이브, {c}의 한계를 넘었어|{c} 기록판을 고쳐야 해, {n}웨이브|{c}의 길에서 {n}웨이브, 최고|{n}웨이브, {c} 신기록이야|축하해, {c} 최고 {n}웨이브|{c}로 쓴 새 기록, {n}웨이브|{n}웨이브, {c}이 웃는다|{c}의 별이 빛나, {n}웨이브');

/* ---------------- the bubble ---------------- */
const KB = { s: '', k: '', where: '', goDone: false };
function kbubOn() { return !!(typeof MS !== 'undefined' && MS && MS.keeper) && gearOn(); }   // not in the legacy (R26) rules
// the one way in: cd / cap, one line drawn, recorded in the 동료 어록, shown where it was said
function campSay(key, v, where) {
  if (!kbubOn() || !SIT[key] || !sitReady(key)) return '';
  const s = lnPick(key, v); if (!s) return '';
  const L = LN_LAST; LN_LAST = null;
  if (L && L.s === s) lnHeard(L.k, L.i);
  KB.s = s; KB.k = key; KB.where = where || '';
  return s;
}
function kbubHtml(where) {
  if (!kbubOn() || !KB.s || KB.where !== where) return '';
  return '<div class="kbub" data-k="' + KB.k + '"><i class="kf"></i><span>' + KB.s + '</span></div>';
}
// short names for the 출정 line ({m} ≤ 7 characters: '소환수 · 해골 기사' -> '해골 기사')
const UNL_SHORT = { chest: '유물 상자' };
function unlShort(u) { return UNL_SHORT[u.id] || u.n.split(' · ').pop(); }
function lastGearN() { return (G.loot27Done || []).filter(function (x) { return x.t === 'gear'; }).length; }
function rewardN() {
  questMeta(); let n = 0;
  for (const q of MS.q.l) if (!q.got && questInfo(q).done) n++;
  if (!MS.q.bonus && MS.q.l.every(function (q) { return q.got; })) n++;
  for (const A of ACH) if (achInfo(A).ready) n++;
  return n;
}
// the 출정 tab: which line (the first that is true), from the same numbers the tab shows
function campPick() {
  const u = G.newUnl || pendingUnlock();
  if (u && KB.unl !== u.id) return ['camp_unlock', { m: unlShort(u), id: u.id }];
  const r = rewardN(); if (r > 0) return ['camp_reward', { n: r }];
  const g = lastGearN(); if (g > 0 && !G.campGearSaid) return ['camp_gear', { n: g }];
  if (G.offline && G.offline.ore > 0) return ['camp_away', { n: G.offline.ore }];
  if (ascOpen() && ascPick() > 0) return ['camp_asc', { n: ascPick() }];   // R30.1: the grade chosen for the next sortie
  const T = MS.today; if (T && (T.lose | 0) >= 3) return ['camp_lose', { n: T.lose | 0 }];
  if ((MS.recStreak | 0) >= 2) return ['camp_win', { n: MS.recStreak | 0 }];
  questMeta(); const left = MS.q.l.filter(function (q) { return !questInfo(q).done; }).length;
  if (left > 0) return ['camp_quest', { n: left }];
  return ['camp_hello', null];
}
function campEnter() {
  KB.goDone = true;
  if (!kbubOn()) return '';
  const P = campPick();
  if (P[0] === 'camp_gear') G.campGearSaid = true;   // said once per haul
  if (P[0] === 'camp_unlock') KB.unl = P[1].id;     // and once per unlock
  return campSay(P[0], P[1], 'go');
}
// the result screen: called at the end of bankRun (the numbers are the ones renderResult prints)
function resPick(extracted) {
  const S = G.summary || {}, X = G.exitI;
  if ((G.bagMelt | 0) > 0) return ['bag_full', { n: G.bagMelt | 0 }];
  if (S.newRec) return ['res_newrec', { n: X ? X.wave : waveNo() }];
  if (!extracted && G.nemEvt && G.nemEvt.nm) return ['res_nem', { m: G.nemEvt.nm }];
  const best = (G.loot27Done || []).filter(function (x) { return x.t === 'gear'; }).reduce(function (a, x) { return Math.max(a, x.it.g); }, -1);
  if (best >= 2) return ['res_loot', { g: GRADES[best].n }];
  if (extracted) return ['res_extract', { n: fmt(S.kept) }];
  const h = G.lastHit, k = h === 'boss' ? 'res_boss' : h === 'elite' ? 'res_elite' : h === 'ranged' ? 'res_ranged' : 'res_mob';
  return [k, { n: X ? X.wave : waveNo() }];
}
function resVoice(extracted) { if (!kbubOn()) return ''; const P = resPick(extracted); return campSay(P[0], P[1], 'res'); }
// the tyrant's choice: the HP the screen prints (Math.ceil(H.hp) / H.mhp)
function decideVoice() {
  if (!kbubOn()) return '';
  const p = Math.round(Math.ceil(H.hp) / H.mhp * 100);
  return campSay(p < 50 ? 'decide_low' : 'decide_high', { p: p }, 'dec');
}
