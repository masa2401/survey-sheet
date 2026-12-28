import { createApp } from 'vue'

import { library } from '@fortawesome/fontawesome-svg-core'
import { faGithub } from '@fortawesome/free-brands-svg-icons'
import { faCopy, faHouse } from '@fortawesome/free-regular-svg-icons'
import {
  faArrowLeft,
  faArrowPointer,
  faArrowRight,
  faArrowUpRightFromSquare,
  faCheck,
  faCircleExclamation,
  faCircleInfo,
  faFileCsv,
  faFilePdf,
  faLightbulb,
  faMagnifyingGlass,
  faMoon,
  faPen,
  faPenToSquare,
  faPrint,
  faRotateRight,
  faShareNodes,
  faSpinner,
  faSun,
  faTriangleExclamation,
  faXmark,
} from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { createPinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'

import App from './App.vue'
import './assets/index.css'
import './assets/print.css'
import router from './router'
import { getDefinition, loadDefinition } from './utils/definition'
import { checkVersion } from './utils/versionCheck'

library.add(
  faPen,
  faTriangleExclamation,
  faCircleExclamation,
  faArrowRight,
  faArrowLeft,
  faPrint,
  faArrowUpRightFromSquare,
  faHouse,
  faCheck,
  faCopy,
  faFileCsv,
  faFilePdf,
  faShareNodes,
  faXmark,
  faSpinner,
  faRotateRight,
  faCircleInfo,
  faArrowPointer,
  faLightbulb,
  faMagnifyingGlass,
  faMoon,
  faSun,
  faPenToSquare,
  faGithub,
)

const bootstrap = async () => {
  // 成功・失敗のどちらでもマウントする。失敗した場合は App.vue がエラー画面を表示する
  await loadDefinition()
  const definition = getDefinition()
  if (definition) document.title = definition.display.appName

  const pinia = createPinia()
  pinia.use(piniaPluginPersistedstate)
  const app = createApp(App)
  app.component('FontAwesomeIcon', FontAwesomeIcon)
  app.use(pinia)
  checkVersion()
  app.use(router)
  app.mount('#app')
}

void bootstrap()
