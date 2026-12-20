<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.

<!-- LOVABLE:END -->

## Store administration

- Preserve campaign artwork and give every banner slide the same aspect ratio as the campaign art so images fill the slide edge to edge on any screen, and make each whole slide clickable.
- Treat Cloud products and store_settings as the storefront source of truth; config defaults only supply missing settings.
- Public product reads must pass the database catalog-visibility check; excluded and unregistered product IDs are not public, while unavailable catalog items and administrator access remain unchanged.
- Keep roles in protected user_roles; initial activation requires a verified session and server-only setup code, with atomic single-owner provisioning.
- Keep uploaded catalog media private and sign only paths referenced by public catalog rows, so storage access does not expose arbitrary files.
- Validate admin edits with shared schemas and enforce every write through authenticated server functions and RLS.
- Shared image validation accepts empty values, private storage references, HTTPS URLs, and safe root-relative paths; bundled and legacy local catalog images must not crash catalog loading.
- Promotions entry points must pass the panel's typed products, settings, images, and revision props; seller dialogs must wait for settings and pass seller-specific controls explicitly to avoid missing-data crashes.

## Diretrizes de trabalho e automação

- Autonomia total: aplique diretamente todas as alterações necessárias no código, dependências e configurações sem interrupções para pedir permissão ou confirmação.
- Sempre realize commit e `git push` automaticamente para o branch `main` após concluir as alterações solicitadas, mantendo mensagens de commit claras e objetivas.
