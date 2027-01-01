// 公式サーバーから見える時計だけを、ASTERIA_SPEED 倍の速さで進める。run.sh が作り、LD_PRELOAD で読みこませる。
//   ゲームは1秒に20回しか進まないので、試験の時間のほとんどは、次の回を待つ時間になっている。
//   台本は秒でなくティックで数えているので、時計を速め、待つ時間を同じ割合で縮めても、中身は変わらない。
//   サーバーのファイルには手を加えない。サーバーの版を上げて速くならなくなったら、使う関数が変わっていないかを見る:
//     nm -D --undefined-only bedrock_server | grep -E 'clock|time|sleep'
#define _GNU_SOURCE
#include <dlfcn.h>
#include <pthread.h>
#include <stdint.h>
#include <stdlib.h>
#include <sys/time.h>
#include <sys/timerfd.h>
#include <time.h>

typedef int64_t ns;
#define SEC 1000000000LL
static ns speed = 1, start[8]; // start は、読みこんだときの、それぞれの時計の時刻
static int (*now)(clockid_t, struct timespec *), (*nap)(const struct timespec *, struct timespec *),
    (*cwait)(pthread_cond_t *, pthread_mutex_t *, const struct timespec *),
    (*tset)(int, int, const struct itimerspec *, struct itimerspec *);

static ns num(const struct timespec *t) { return t->tv_sec * SEC + t->tv_nsec; }
static struct timespec spec(ns v) { return (struct timespec){v / SEC, v % SEC}; }
// CPUを使った時間を数える時計(2と3)は、速めない
static int wall(clockid_t c) { return c == CLOCK_REALTIME || c == CLOCK_MONOTONIC || (c >= 4 && c <= 7); }
// 「ずっと待つ」という意味の大きな値は、計算すると桁があふれるので、そのまま渡す
static int forever(const struct timespec *t) { return t->tv_sec < 0 || t->tv_sec > 4 * SEC; }
// 速めた時計の時刻を、本当の時刻に直す。起動してからの秒か、1970年からの秒かは、大きさで分かる
static struct timespec real(const struct timespec *t) {
  ns from = start[t->tv_sec > SEC ? CLOCK_REALTIME : CLOCK_MONOTONIC];
  return spec(from + (num(t) - from) / speed);
}

// ほかの部品の初期化が先に時計を読むことがあるので、はじめて使われたときにも呼ぶ
__attribute__((constructor)) static void init(void) {
  if (now) return;
  int (*clock)(clockid_t, struct timespec *) = dlsym(RTLD_NEXT, "clock_gettime");
  nap = dlsym(RTLD_NEXT, "nanosleep");
  tset = dlsym(RTLD_NEXT, "timerfd_settime");
  // 同じ名前の古い形(2.2.5)があり、dlsym はそちらを返すことがある
  cwait = dlvsym(RTLD_NEXT, "pthread_cond_timedwait", "GLIBC_2.3.2");
  struct timespec t;
  for (int c = 0; c < 8; c++)
    if (wall(c) && !clock(c, &t)) start[c] = num(&t);
  const char *s = getenv("ASTERIA_SPEED");
  if (s && atoi(s) > 1) speed = atoi(s);
  now = clock;
}

int clock_gettime(clockid_t c, struct timespec *t) {
  if (!now) init();
  int r = now(c, t);
  if (!r && wall(c)) *t = spec(start[c] + (num(t) - start[c]) * speed);
  return r;
}
int gettimeofday(struct timeval *v, void *zone) {
  (void)zone;
  struct timespec t;
  int r = clock_gettime(CLOCK_REALTIME, &t);
  if (!r) *v = (struct timeval){t.tv_sec, t.tv_nsec / 1000};
  return r;
}
time_t time(time_t *out) {
  struct timespec t;
  clock_gettime(CLOCK_REALTIME, &t);
  if (out) *out = t.tv_sec;
  return t.tv_sec;
}

int nanosleep(const struct timespec *want, struct timespec *left) {
  if (!now) init();
  if (forever(want)) return nap(want, left);
  struct timespec t = spec(num(want) / speed);
  int r = nap(&t, left);
  if (r && left) *left = spec(num(left) * speed);
  return r;
}
int pthread_cond_timedwait(pthread_cond_t *c, pthread_mutex_t *m, const struct timespec *until) {
  if (!now) init();
  if (forever(until)) return cwait(c, m, until);
  struct timespec t = real(until);
  return cwait(c, m, &t);
}
int timerfd_settime(int fd, int flags, const struct itimerspec *want, struct itimerspec *old) {
  if (!now) init();
  struct itimerspec t = *want;
  // 0は「止める」という意味なので、縮めても0にしない
  if (num(&t.it_interval)) t.it_interval = spec(num(&t.it_interval) / speed + 1);
  if (num(&t.it_value) && !forever(&t.it_value))
    t.it_value = flags & TFD_TIMER_ABSTIME ? real(&t.it_value) : spec(num(&t.it_value) / speed + 1);
  return tset(fd, flags, &t, old);
}
