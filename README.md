# PickerWhale

A spinning name picker and pod generator for teachers on a classroom smartboard, built as a
Google Apps Script web app. The vocabulary is in [CONTEXT.md](CONTEXT.md); how to deploy is in
[apps-script/README.md](apps-script/README.md) and [provisioning/README.md](provisioning/README.md).

## Screenshots

The wheel, with a Group's Entries in the sidebar:

![The PickerWhale wheel](assets/screenshots/wheel.png)

A Spin's result. Picked Entries come off the wheel for the rest of the Round:

![A Spin result](assets/screenshots/surfaced.png)

A Group sorted into Pods:

![Pods](assets/screenshots/pods.png)

## This copy is anonymized

School names, people, addresses and Google resource ids have been replaced. To run it, put real
values back in:

| Placeholder | Where |
|---|---|
| `@example.org` | `STAFF_DOMAIN` in `apps-script/Code.js` and `provisioning/Provision.js` |
| `admin@example.org` | the bug-report link in `apps-script/Index.html` |
| `CONTROL_ID = ''` | `apps-script/Code.js`: the id of the control spreadsheet |
| `APP_SCRIPT_ID`, `DEPLOYMENT_ID` | `apps-script/README.md`; the real values live in the untracked `.clasp.json` and `.deployment-id` |

"The admin" in comments and docs is whoever deploys the script. The design notes in
`wayfinder-apps-script/` mention an earlier self-hosted version; that code and its notes are not
included.

## Test data

`samples/` holds made-up rosters only. The names are real Formula 1 drivers (as students) and team
principals (as teachers), all public figures; the grades, classes and `999xxx` student numbers are
invented. Never commit a real roster; `samples/*real*` is ignored for that reason.

## License

MIT, see [LICENSE](LICENSE).
