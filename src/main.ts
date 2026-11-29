import { mount } from 'svelte'
import './app.css'
import App from './App.svelte'
import { applyTheme } from './lib/theme'
import { setLang } from './lib/i18n'

const params = new URLSearchParams(location.search)
const lang = params.get('lang')
if (lang === 'ar' || lang === 'de') setLang(lang)
applyTheme('auto')

export default mount(App, { target: document.getElementById('app')! })
