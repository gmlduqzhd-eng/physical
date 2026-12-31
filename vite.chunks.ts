import type { Plugin } from 'vite'

/**
 * 화면 파일 묶기.
 *
 * 그대로 두면 여러 화면이 함께 쓰는 부품이 하나하나 따로 파일이 되어, 활동 찾기를 처음 열 때 파일을 90개 받았다.
 * 교실 와이파이에서는 크기보다 개수가 느리게 만든다. 그래서 늘 함께 받는 것만 네 묶음으로 모은다.
 *
 * - react:   앱의 뼈대. 배포가 바뀌어도 그대로라 다시 받지 않는다.
 * - icons:   그림 단추(모두 합쳐 약 15KB).
 * - app:     어느 화면에서나 쓰는 것.
 * - records: 수업 도구·종목 교실과 수업 화면이 함께 쓰는 우리 반 기록.
 * - lessons: 활동 찾기·오늘 수업·저학년 놀이터·놀이 화면이 함께 쓰는 활동 자료.
 *
 * 처음 화면과 학생 휴대폰(LIGHT)이 쓰는 부품은 큰 묶음에 넣지 않는다. 넣으면 학생이 들어올 때 활동 자료까지 받는다.
 * 부품을 쓰는 화면이 많을수록 앞 묶음에 들어가므로(어떤 부품이 쓰는 부품은 늘 그 부품보다 많은 화면이 쓴다) 묶음끼리 서로 물고 도는 일이 없다.
 */
const screen = (names: string) => new RegExp(`/src/presentation/(?:${names})\\.tsx$`)
const LIGHT = screen('UnifiedHomePage|Lobby|QuickJoin|MobileMissionView|BoardEntry|TeacherGuidePage|FunRemotePage')
const MIDDLE = screen('ClassTools|SportsClassroom|ScoreBoard')
const LESSON = screen('ActivityLibrary|TodayLesson|LowPlayground|GamePlayPage|WeekPlanPage|SoloToday|ClassScreenPage|ClassProgressPage|GameHub')

/** 부품 하나가 들어갈 묶음. null이면 도구가 알아서 나눈다. users: 이 부품을 쓰는 화면(시작 파일은 'entry'). */
export function chunkOf(id: string, users: ReadonlySet<string>): string | null {
  if (!users.size) return null
  // 스타일은 순서가 곧 모양이다. 시작할 때 쓰는 것은 모두 app 한 파일에 원래 순서대로 두고, 나머지는 쓰는 화면을 따라간다.
  if (/\.css(?:$|\?)/.test(id)) return users.has('entry') ? 'app' : null
  if (/\/node_modules\/lucide-react\//.test(id)) return 'icons'
  const every = users.has('entry')
  if (every && /\/node_modules\/(?:react|react-dom|scheduler|react-router|react-router-dom)\//.test(id)) return 'react'
  if (every) return 'app'
  if (users.size < 2) return null
  const list = [...users], some = (rule: RegExp) => list.some(user => rule.test(user))
  if (some(LIGHT)) return null
  if (some(MIDDLE)) return users.size >= 9 ? 'records' : null
  return list.filter(user => LESSON.test(user)).length >= 3 ? 'lessons' : null
}

/** 부품마다 어느 화면이 쓰는지 센 뒤(buildEnd) 그 결과로 묶음을 정한다. */
export function screenChunks() {
  const users = new Map<string, Set<string>>(), starts = new Set<string>()
  const plugin: Plugin = {
    name: 'screen-chunks',
    apply: 'build',
    buildEnd() {
      users.clear(); starts.clear()
      for (const id of this.getModuleIds()) {
        const info = this.getModuleInfo(id)
        if (!info || !(info.isEntry || info.dynamicImporters.length)) continue
        // 시작 파일(main.tsx)은 따로 둔다. index.html이 이 파일 이름으로 새 배포를 알아챈다(deployCheck).
        if (info.isEntry) { starts.add(id); info.importedIds.forEach(main => { if (/\/src\/main\.tsx/.test(main)) starts.add(main) }) }
        const seen = new Set<string>(), todo = [id]
        for (let at = todo.pop(); at !== undefined; at = todo.pop()) {
          if (seen.has(at)) continue
          seen.add(at)
          if (!users.has(at)) users.set(at, new Set())
          users.get(at)!.add(info.isEntry ? 'entry' : id)
          todo.push(...(this.getModuleInfo(at)?.importedIds ?? []))
        }
      }
    },
  }
  const name = (id: string) => starts.has(id) ? null : chunkOf(id, users.get(id) ?? new Set())
  return { plugin, codeSplitting: { includeDependenciesRecursively: false, groups: [{ name }] } }
}
