# Issue tracker: GitHub

План работ (spec) и задачи этого репозитория живут в GitHub Issues: https://github.com/l1mezzoff/Bokovoy-Winter/issues. Все действия через `gh`; репозиторий он определяет сам по `git remote`, если запускать внутри клона.

## Правила этого репозитория

- Репозиторий открыт всему интернету, задачи тоже. В них только игра: без личного, паролей, ключей и путей с именем пользователя.
- Пиши по-русски, коротко и простыми словами, как требует `AGENTS.md`. Понятия называй словами из `GLOSSARY.md`.

## Conventions

- **Создать задачу**: `gh issue create --title "..." --body-file <файл>`. Длинный текст передавай файлом в UTF-8: так не портятся русские буквы.
- **Прочитать задачу**: `gh issue view <номер> --json number,title,body,labels,comments`.
- **Список задач**: `gh issue list --state open --json number,title,body,labels,comments --jq '[.[] | {number, title, body, labels: [.labels[].name], comments: [.comments[].body]}]'`, при нужде с `--label` и `--state`.
- **Сделать подзадачей (sub-issue)**: `gh issue create --parent <родитель> ...` или потом `gh issue edit <родитель> --add-sub-issue <номер>` (`gh` 2.94 и новее). Если `gh` старый: `gh api --method POST repos/<owner>/<repo>/issues/<родитель>/sub_issues -F sub_issue_id=<database id>`. Если подзадачи недоступны, напиши `Part of #<родитель>` первой строкой.
- **Комментарий**: `gh issue comment <номер> --body-file <файл>`.
- **Метки**: `gh issue edit <номер> --add-label "..."` / `--remove-label "..."`. Названия в `triage-labels.md`.
- **Закрыть**: `gh issue close <номер> --comment "..."`.

## Blocking

Что чего ждёт, записывай встроенными зависимостями GitHub, их видно на странице задачи.

- При создании: `gh issue create --blocked-by <номер>,<номер> ...`. Позже: `gh issue edit <номер> --add-blocked-by <номер>`.
- Если `gh` старый: `gh api --method POST repos/<owner>/<repo>/issues/<задача>/dependencies/blocked_by -F issue_id=<database id>`, где database id даёт `gh api repos/<owner>/<repo>/issues/<n> --jq .id` (это не `#номер` и не `node_id`).
- Если зависимости недоступны, напиши `Blocked by: #<n>, #<n>` первой строкой.
- Открытые помехи показывает `issue_dependencies_summary.blocked_by`. Задачу можно брать, когда все, кого она ждёт, закрыты.

## Pull requests as a triage surface

**PRs as a request surface: no.** _(Поставь `yes`, если чужие PR надо разбирать как просьбы; этот флаг читает `/triage`.)_

При `yes` PR проходят те же метки, что и задачи:

- **Прочитать PR**: `gh pr view <номер> --comments` и `gh pr diff <номер>`.
- **Список чужих PR**: `gh api --paginate 'repos/{owner}/{repo}/pulls?state=open' --jq '.[] | select(.author_association | IN("OWNER","MEMBER","COLLABORATOR") | not) | {number, title, author: .user.login, author_association, labels: [.labels[].name]}'`.
- **Комментарий, метка, закрытие**: `gh pr comment`, `gh pr edit --add-label` / `--remove-label`, `gh pr close`.

Номера у задач и PR общие: `#42` сначала проверь через `gh pr view 42`, потом через `gh issue view 42`.

## When a skill says "publish to the issue tracker"

Создай задачу в GitHub Issues.

## When a skill says "fetch the relevant ticket"

Прочитай её, как в «Прочитать задачу» выше.

## Wayfinding operations

Для `/wayfinder`. Карта (**map**) — одна задача, её вопросы — подзадачи.

- **Map**: задача с меткой `wayfinder:map`, в ней Notes / Decisions-so-far / Fog.
- **Child ticket**: подзадача карты с меткой `wayfinder:<type>` (`research`/`prototype`/`grilling`/`task`). Взятую задачу назначают на того, кто её ведёт.
- **Blocking**: как в разделе выше.
- **Frontier query**: открытые подзадачи карты без открытых помех и без исполнителя; берётся первая по порядку карты.
- **Claim**: `gh issue edit <n> --add-assignee @me`, первым действием.
- **Resolve**: `gh issue comment <n>` с ответом, затем `gh issue close <n>`, затем краткая суть и ссылка в Decisions-so-far карты.
