import DefaultTheme from 'vitepress/theme'
import type { Theme } from 'vitepress'
import { h } from 'vue'
import BaseImage from './components/BaseImage.vue'
import HomeAsciiHero from './components/HomeAsciiHero.vue'
import StudentShowcase from './components/StudentShowcase.vue'
import StudentVoices from './components/StudentVoices.vue'
import AlumniDirectory from './components/AlumniDirectory.vue'
import SiteCounter from './components/SiteCounter.vue'
import AnthemCard from './components/AnthemCard.vue'
import EcosystemNav from './components/EcosystemNav.vue'
import NightSchoolHome from './components/NightSchoolHome.vue'
import FinaleWall from './components/FinaleWall.vue'
import FinaleSubmit from './components/FinaleSubmit.vue'
import OpenCoursesPage from './components/OpenCoursesPage.vue'
import './custom.css'
import './motion-home.css'
import './site-theme.css'

const theme: Theme = {
  extends: DefaultTheme,
  Layout: () => {
    return h(DefaultTheme.Layout, null, {
      'doc-footer-before': () => h(EcosystemNav, { showSlogan: false }),
      'layout-bottom': () => h(SiteCounter)
    })
  },
  enhanceApp({ app }) {
    app.component('BaseImage', BaseImage)
    app.component('HomeAsciiHero', HomeAsciiHero)
    app.component('StudentShowcase', StudentShowcase)
    app.component('StudentVoices', StudentVoices)
    app.component('AlumniDirectory', AlumniDirectory)
    app.component('SiteCounter', SiteCounter)
    app.component('AnthemCard', AnthemCard)
    app.component('EcosystemNav', EcosystemNav)
    app.component('NightSchoolHome', NightSchoolHome)
    app.component('FinaleWall', FinaleWall)
    app.component('FinaleSubmit', FinaleSubmit)
    app.component('OpenCoursesPage', OpenCoursesPage)
  }
}

export default theme
