/**
 * @author Luuxis
 * Luuxis License v1.0 (voir fichier LICENSE pour les détails en FR/EN)
 */
import { config, database, logger, changePanel, appdata, setStatus, pkg, popup } from '../utils.js'

const { Launch, Status } = require('minecraft-java-core')
const { shell, ipcRenderer } = require('electron')

class Home {
    static id = "home";
    async init(config) {
        this.config = config;
        this.db = new database();
        this.news()
        this.socialLick()
        this.instancesSelect()
        document.querySelector('.settings-btn').addEventListener('click', e => changePanel('settings'))
    }

    async news() {
        let newsElement = document.querySelector('.news-list');
        let news = await config.getNews(this.config).then(res => res).catch(err => false);
        if (news) {
            if (!news.length) {
                let blockNews = document.createElement('div');
                const date = this.getdate(new Date())
                blockNews.classList.add('news-block');
                blockNews.innerHTML = `
                    <div class="news-header">
                        <img class="server-status-icon" src="assets/images/icon/icon.png">
                        <div class="header-text">
                            <div class="title">Aucun news n'ai actuellement disponible.</div>
                        </div>
                        <div class="date">
                            <div class="day">${date.day}</div>
                            <div class="month">${date.month}</div>
                        </div>
                    </div>
                    <div class="news-content">
                        <div class="bbWrapper">
                            <p>Vous pourrez suivre ici toutes les news relative au serveur.</p>
                        </div>
                    </div>`
                newsElement.appendChild(blockNews);
            } else {
                for (let News of news) {
                    let date = this.getdate(News.publish_date)
                    let blockNews = document.createElement('div');
                    blockNews.classList.add('news-block');
                    blockNews.innerHTML = `
                        <div class="news-header">
                            <img class="server-status-icon" src="assets/images/icon/icon.png">
                            <div class="header-text">
                                <div class="title">${News.title}</div>
                            </div>
                            <div class="date">
                                <div class="day">${date.day}</div>
                                <div class="month">${date.month}</div>
                            </div>
                        </div>
                        <div class="news-content">
                            <div class="bbWrapper">
                                <p>${News.content.replace(/\n/g, '</br>')}</p>
                                <p class="news-author">Auteur - <span>${News.author}</span></p>
                            </div>
                        </div>`
                    newsElement.appendChild(blockNews);
                }
            }
        } else {
            let blockNews = document.createElement('div');
            const date = this.getdate(new Date())
            blockNews.classList.add('news-block');
            blockNews.innerHTML = `
                <div class="news-header">
                        <img class="server-status-icon" src="assets/images/icon/icon.png">
                        <div class="header-text">
                            <div class="title">Error.</div>
                        </div>
                        <div class="date">
                            <div class="day">${date.day}</div>
                            <div class="month">${date.month}</div>
                        </div>
                    </div>
                    <div class="news-content">
                        <div class="bbWrapper">
                            <p>Impossible de contacter le serveur des news.</br>Merci de vérifier votre configuration.</p>
                        </div>
                    </div>`
            newsElement.appendChild(blockNews);
        }
    }

    socialLick() {
        let socials = document.querySelectorAll('.social-block')

        socials.forEach(social => {
            social.addEventListener('click', e => {
                shell.openExternal(e.target.dataset.url)
            })
        });
    }

    /**
     * Events : chaque instance du serveur est un event (Conquête Spatiale, TracteurRace...).
     * config.evenement_actuel désigne l'event du moment : le launcher s'y place dès que les organisateurs
     * le changent, et chacun peut ensuite choisir un autre event visible dans la liste.
     */
    async instancesSelect() {
        let configClient = await this.db.readData('configClient')
        let auth = await this.db.readData('accounts', configClient.account_selected)
        let all = await config.getInstanceList().catch(() => [])
        let events = visibleEvents(all, auth?.name)

        let instanceBTN = document.querySelector('.play-instance')
        let instancePopup = document.querySelector('.instance-popup')
        let eventsGrid = document.querySelector('.instances-List')
        let instanceCloseBTN = document.querySelector('.close-popup')

        if (!events.length) {
            document.querySelector('.instance-select').style.display = 'none'
            document.querySelector('.play-event-name').textContent = 'Aucun event disponible'
            await setStatus(null)
            return
        }
        if (events.length === 1) {
            document.querySelector('.instance-select').style.display = 'none'
            instanceBTN.style.paddingRight = '0'
        }

        let current = this.config.evenement_actuel
        let selected = events.find(e => e.name == configClient?.instance_select)?.name
        // nouvel event du moment annoncé par les organisateurs : on s'y place
        if (current && current !== configClient.evenement_vu && events.find(e => e.name == current)) selected = current
        if (!selected) selected = (events.find(e => e.name == current) ?? events[0]).name
        configClient.instance_select = selected
        configClient.evenement_vu = current ?? null
        await this.db.updateData('configClient', configClient)
        await this.applyEvent(events.find(e => e.name == selected))

        const renderGrid = () => {
            eventsGrid.innerHTML = ''
            for (let ev of events) eventsGrid.appendChild(this.eventCard(ev, ev.name == selected, ev.name == current))
        }

        eventsGrid.addEventListener('click', async e => {
            let card = e.target.closest('.event-card')
            if (!card) return
            selected = card.dataset.name
            let configClient = await this.db.readData('configClient')
            configClient.instance_select = selected
            await this.db.updateData('configClient', configClient)
            instancePopup.style.display = 'none'
            await this.applyEvent(events.find(ev => ev.name == selected))
        })

        instanceBTN.addEventListener('click', async e => {
            if (e.target.classList.contains('instance-select')) {
                renderGrid()
                instancePopup.style.display = 'flex'
                return
            }
            this.startGame()
        })

        instanceCloseBTN.addEventListener('click', () => instancePopup.style.display = 'none')
        instancePopup.addEventListener('click', e => {
            if (e.target === instancePopup) instancePopup.style.display = 'none'
        })
    }

    /** Affiche l'event choisi : nom, couleur d'accent, état du serveur. */
    async applyEvent(ev) {
        if (!ev) return
        document.querySelector('.play-event-name').textContent = eventTitle(ev)
        let color = safeColor(ev.couleur)
        if (color) document.body.style.setProperty('--element-color', color)
        else document.body.style.removeProperty('--element-color')
        await setStatus(ev.status ? { ...ev.status, nameServer: eventTitle(ev) } : null)
    }

    /** Carte d'un event dans la liste : bannière, titre, date, description, version, joueurs en ligne. */
    eventCard(ev, isSelected, isCurrent) {
        let card = document.createElement('div')
        card.className = 'event-card' + (isSelected ? ' event-selected' : '')
        card.dataset.name = ev.name
        let color = safeColor(ev.couleur) ?? 'var(--element-color)'
        card.style.setProperty('--event-color', color)

        let banner = document.createElement('div')
        banner.className = 'event-banner'
        if (ev.image && /^https?:\/\//.test(ev.image)) banner.style.backgroundImage = `url("${encodeURI(ev.image)}")`
        if (isCurrent) banner.appendChild(badge('En ce moment', 'event-badge-now'))
        if (isSelected) banner.appendChild(badge('Sélectionné', 'event-badge-selected'))
        card.appendChild(banner)

        let body = document.createElement('div')
        body.className = 'event-body'
        let title = document.createElement('div')
        title.className = 'event-title'
        title.textContent = eventTitle(ev)
        body.appendChild(title)

        let meta = document.createElement('div')
        meta.className = 'event-meta'
        let parts = []
        let date = eventDate(ev.date)
        if (date) parts.push(date)
        if (ev.loader?.minecraft_version) parts.push(`Minecraft ${ev.loader.minecraft_version}`)
        if (ev.loader?.loader_type && ev.loader.loader_type !== 'none') parts.push(capitalize(ev.loader.loader_type))
        meta.textContent = parts.join('  ·  ')
        body.appendChild(meta)

        if (ev.description) {
            let desc = document.createElement('div')
            desc.className = 'event-description'
            desc.textContent = ev.description
            body.appendChild(desc)
        }

        let status = document.createElement('div')
        status.className = 'event-status'
        status.textContent = ev.status ? 'Serveur : vérification...' : 'Pas de serveur'
        body.appendChild(status)
        card.appendChild(body)

        if (ev.status?.ip) {
            new Status(ev.status.ip, ev.status.port).getStatus().then(res => {
                if (res && !res.error) {
                    status.classList.add('event-online')
                    let n = res.playersConnect ?? 0
                    status.textContent = `En ligne  ·  ${n} joueur${n > 1 ? 's' : ''}`
                } else {
                    status.classList.add('event-offline')
                    status.textContent = 'Serveur fermé'
                }
            }).catch(() => {
                status.classList.add('event-offline')
                status.textContent = 'Serveur fermé'
            })
        }
        return card
    }

    async startGame() {
        let launch = new Launch()
        let configClient = await this.db.readData('configClient')
        let instance = await config.getInstanceList()
        let authenticator = await this.db.readData('accounts', configClient.account_selected)
        let options = instance.find(i => i.name == configClient.instance_select)

        let playInstanceBTN = document.querySelector('.play-instance')
        let infoStartingBOX = document.querySelector('.info-starting-game')
        let infoStarting = document.querySelector(".info-starting-game-text")
        let progressBar = document.querySelector('.progress-bar')

        let opt = {
            url: options.url,
            authenticator: authenticator,
            timeout: 30000, // 10 s coupait les gros fichiers (Create : 19 Mo) sur les connexions lentes
            path: `${await appdata()}/${process.platform == 'darwin' ? this.config.dataDirectory : `.${this.config.dataDirectory}`}`,
            instance: options.name,
            version: options.loader.minecraft_version,
            detached: configClient.launcher_config.closeLauncher == "close-all" ? false : true,
            downloadFileMultiple: configClient.launcher_config.download_multi,
            intelEnabledMac: configClient.launcher_config.intelEnabledMac,

            loader: {
                type: options.loader.loader_type,
                build: options.loader.loader_version,
                enable: options.loader.loader_type == 'none' ? false : true
            },

            verify: options.verify,

            ignored: [...options.ignored],

            java: {
                path: configClient.java_config.java_path,
            },

            JVM_ARGS:  options.jvm_args ? options.jvm_args : [],
            GAME_ARGS: options.game_args ? options.game_args : [],

            screen: {
                width: configClient.game_config.screen_size.width,
                height: configClient.game_config.screen_size.height
            },

            memory: {
                min: `${configClient.java_config.java_memory.min * 1024}M`,
                max: `${configClient.java_config.java_memory.max * 1024}M`
            }
        }

        launch.Launch(opt);

        playInstanceBTN.style.display = "none"
        infoStartingBOX.style.display = "block"
        progressBar.style.display = "";
        ipcRenderer.send('main-window-progress-load')

        launch.on('extract', extract => {
            ipcRenderer.send('main-window-progress-load')
            console.log(extract);
        });

        launch.on('progress', (progress, size) => {
            infoStarting.innerHTML = `Téléchargement ${((progress / size) * 100).toFixed(0)}%`
            ipcRenderer.send('main-window-progress', { progress, size })
            progressBar.value = progress;
            progressBar.max = size;
        });

        launch.on('check', (progress, size) => {
            infoStarting.innerHTML = `Vérification ${((progress / size) * 100).toFixed(0)}%`
            ipcRenderer.send('main-window-progress', { progress, size })
            progressBar.value = progress;
            progressBar.max = size;
        });

        launch.on('estimated', (time) => {
            let hours = Math.floor(time / 3600);
            let minutes = Math.floor((time - hours * 3600) / 60);
            let seconds = Math.floor(time - hours * 3600 - minutes * 60);
            console.log(`${hours}h ${minutes}m ${seconds}s`);
        })

        launch.on('speed', (speed) => {
            console.log(`${(speed / 1067008).toFixed(2)} Mb/s`)
        })

        launch.on('patch', patch => {
            console.log(patch);
            ipcRenderer.send('main-window-progress-load')
            infoStarting.innerHTML = `Patch en cours...`
        });

        launch.on('data', (e) => {
            progressBar.style.display = "none"
            if (configClient.launcher_config.closeLauncher == 'close-launcher') {
                ipcRenderer.send("main-window-hide")
            };
            new logger('Minecraft', '#36b030');
            ipcRenderer.send('main-window-progress-load')
            infoStarting.innerHTML = `Demarrage en cours...`
            console.log(e);
        })

        launch.on('close', code => {
            if (configClient.launcher_config.closeLauncher == 'close-launcher') {
                ipcRenderer.send("main-window-show")
            };
            ipcRenderer.send('main-window-progress-reset')
            infoStartingBOX.style.display = "none"
            playInstanceBTN.style.display = "flex"
            infoStarting.innerHTML = `Vérification`
            new logger(pkg.name, '#7289da');
            console.log('Close');
        });

        launch.on('error', err => {
            let popupError = new popup()
            const message = describeError(err);
            logLaunchError(opt.path, err, message);

            popupError.openPopup({
                title: 'Erreur',
                content: `${message}<br><br><small>Détails : ${opt.path}/launcher-erreurs.log</small>`,
                color: 'red',
                options: true
            })

            if (configClient.launcher_config.closeLauncher == 'close-launcher') {
                ipcRenderer.send("main-window-show")
            };
            ipcRenderer.send('main-window-progress-reset')
            infoStartingBOX.style.display = "none"
            playInstanceBTN.style.display = "flex"
            infoStarting.innerHTML = `Vérification`
            new logger(pkg.name, '#7289da');
            console.log(err);
        });
    }

    getdate(e) {
        let date = new Date(e)
        let year = date.getFullYear()
        let month = date.getMonth() + 1
        let day = date.getDate()
        let allMonth = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
        return { year: year, month: allMonth[month - 1], day: day }
    }
}
/** Events visibles pour ce joueur : non masqués, liste blanche respectée, triés par « ordre ». */
function visibleEvents(instances, playerName) {
    return instances
        .filter(i => i && i.name && i.visible !== false)
        .filter(i => !i.whitelistActive || (i.whitelist ?? []).includes(playerName))
        .sort((a, b) => (a.ordre ?? 0) - (b.ordre ?? 0))
}

function eventTitle(ev) {
    return ev.titre || ev.status?.nameServer || ev.name
}

/** Couleur « #RRGGBB » ou « #RGB » venant du serveur ; tout le reste est ignoré. */
function safeColor(c) {
    return typeof c === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c.trim()) ? c.trim() : null
}

/** Date ISO (2026-12-20) affichée « 20 décembre 2026 » ; un texte libre (« Samedi 21 h ») est gardé tel quel. */
function eventDate(d) {
    if (!d) return ''
    if (/^\d{4}-\d{2}-\d{2}/.test(d)) {
        let date = new Date(d)
        if (!isNaN(date)) return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
    }
    return String(d)
}

function capitalize(s) {
    return s.charAt(0).toUpperCase() + s.slice(1)
}

function badge(text, cls) {
    let b = document.createElement('span')
    b.className = `event-badge ${cls}`
    b.textContent = text
    return b
}

/** Message lisible quelle que soit la forme de l'erreur (texte, Error, objet de minecraft-java-core). */
function describeError(err) {
    if (!err) return 'Erreur inconnue';
    if (typeof err === 'string') return err;
    const inner = err.error ?? err;
    if (typeof inner === 'string') return inner;
    if (inner.message) return inner.message;
    if (err.message) return err.message;
    try {
        const json = JSON.stringify(err);
        return json && json !== '{}' ? json : String(err);
    } catch {
        return String(err);
    }
}

/** Garde une trace des erreurs de lancement, à envoyer aux organisateurs en cas de souci. */
function logLaunchError(gamePath, err, message) {
    try {
        const fs = require('fs');
        fs.mkdirSync(gamePath, { recursive: true });
        let details;
        try {
            details = err?.stack ?? err?.error?.stack ?? JSON.stringify(err, null, 2);
        } catch {
            details = String(err);
        }
        fs.appendFileSync(`${gamePath}/launcher-erreurs.log`, `[${new Date().toISOString()}] ${message}\n${details}\n\n`);
    } catch (e) {
        console.error("Impossible d'écrire le log d'erreur", e);
    }
}

export default Home;