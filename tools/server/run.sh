#!/usr/bin/env bash
# 公式サーバーを使い捨てのフォルダーで動かす。tools/server/test.mjs から呼ばれる(Windowsでは、WSLの中で動く)
#   run.sh receive <置き場所>                   … 標準入力のtarを受けとって広げる
#   run.sh check <本体>                         … 起動できる状態かを確かめ、本体の場所を返す
#   run.sh fast <作業場所>                      … 時計を速める部品を作る。作れないときは失敗で終わる
#   run.sh one <本体> <作業場所> <名前> <シナリオ> <記録の保存先> <port> <最大の秒数> <起動の回数> [時計の倍率]
#   run.sh clean <作業場所>
set -u
cmd=$1
shift

case $cmd in
receive)
  dir=${1/#\~/$HOME}
  # 途中で止まっても半端な物が残らないように、全部そろってから名前を付ける
  rm -rf "$dir" "$dir.part" && mkdir -p "$dir.part" && tar -C "$dir.part" -xf - && mv "$dir.part" "$dir"
  ;;

check)
  base=${1/#\~/$HOME}
  [ -f "$base/bedrock_server" ] || exit 2
  chmod +x "$base/bedrock_server" || exit 1
  # 必要な部品がそろっているか、ここで分かるようにする
  missing=$(LD_LIBRARY_PATH="$base" ldd "$base/bedrock_server" | grep 'not found')
  if [ -n "$missing" ]; then
    echo "サーバーに必要な部品が、このLinuxにありません:" >&2
    echo "$missing" >&2
    exit 1
  fi
  echo "$base"
  ;;

fast)
  so=$1/fastclock.so
  cc -O2 -shared -fPIC -o "$so" "$(dirname "$0")/fastclock.c" -ldl -lpthread || exit 1
  # 読みこめない部品は、警告が出るだけで無視される。ふだんの速さのまま時間切れにならないように、ここで確かめる
  [ -z "$(LD_PRELOAD=$so env true 2>&1)" ]
  ;;

one)
  base=$1 work=$2 name=$3 scenario=$4 log=$5 port=$6 max=$7 runs=$8 speed=${9:-1}
  dir=$work/$name
  rm -rf "$dir" && mkdir -p "$dir/worlds" "$dir/config/default" || exit 1
  pid=
  trap '[ -n "$pid" ] && kill -9 "$pid" 2>/dev/null; rm -rf "$dir"' EXIT
  for f in bedrock_server behavior_packs resource_packs definitions data packetlimitconfig.json profanity_filter.wlist; do
    [ -e "$base/$f" ] && ln -s "$base/$f" "$dir/$f"
  done
  cp "$base/config/default/permissions.json" "$dir/config/default/"
  echo '[]' >"$dir/allowlist.json"
  echo '[]' >"$dir/permissions.json"
  cp -r "$work/world" "$dir/worlds/w"
  printf 'export default "%s";\n' "$scenario" >"$dir/worlds/w/behavior_packs/BP/scripts/test_cfg.js"
  # 外からは入れないようにする(参加できる人の一覧を空にして使う)。遊ぶ役は、サーバーの中のシミュレートプレイヤー
  sed -e "s/^server-port=.*/server-port=$port/" -e "s/^server-portv6=.*/server-portv6=$((port + 1))/" \
    -e 's/^level-name=.*/level-name=w/' -e 's/^allow-list=.*/allow-list=true/' \
    -e 's/^enable-lan-visibility=.*/enable-lan-visibility=false/' \
    -e 's/^content-log-console-output-enabled=.*/content-log-console-output-enabled=true/' \
    -e 's/^content-log-level=.*/content-log-level=verbose/' \
    -e 's/^gamemode=.*/gamemode=survival/' -e 's/^difficulty=.*/difficulty=normal/' \
    "$base/server.properties" >"$dir/server.properties"
  fast=
  if [ "$speed" -gt 1 ]; then
    fast=$work/fastclock.so
    # サーバーは、スクリプトが10秒戻らないと固まったと見なし、外のサービスに60秒つながらないと止まる。
    # どちらも速めた時計で数えるので、その分を延ばす(待つ時間の上限は600)
    printf '\nscript-watchdog-hang-threshold=%s\nminecraft-services-timeout=600\n' $((10000 * speed)) >>"$dir/server.properties"
  fi
  cd "$dir" || exit 1
  mkfifo in
  exec 3<>in
  : >all.log
  for _ in $(seq "$runs"); do
    : >out.log
    ASTERIA_SPEED=$speed LD_PRELOAD=$fast LD_LIBRARY_PATH=. ./bedrock_server <in >out.log 2>&1 &
    pid=$!
    end=$((SECONDS + max))
    while kill -0 "$pid" 2>/dev/null && [ $SECONDS -lt $end ]; do
      grep -qE 'TESTDONE|ran with error|failed to create context' out.log && break
      sleep 0.2
    done
    if ! kill -0 "$pid" 2>/dev/null; then
      wait "$pid"
      # サーバーの記録は、改行なしで終わることがある
      printf '\n[run.sh] サーバーが途中で終わりました(終了コード %s)\n' $? >>out.log
    fi
    echo stop >&3
    for _ in $(seq 100); do
      kill -0 "$pid" 2>/dev/null || break
      sleep 0.2
    done
    kill -9 "$pid" 2>/dev/null
    pid=
    cat out.log >>all.log
  done
  cp all.log "$log"
  ;;

clean)
  rm -rf "$1"
  ;;
esac
