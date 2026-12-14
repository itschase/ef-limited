# Setup messages

Only the account configured by DISCORD_PRIMARY_ADMINISTRATOR can use /admin/onboarding. Live delivery starts paused. Manual delivery, welcome messages and reminders each have a separate switch. All start off. Discord must accept a private message before it counts as accepted.

## Before enabling

1. Deploy the application, leaving the existing /interactions endpoint in place. The normal database bootstrap creates the setup tables. No new token, OAuth scope or bot permission is required.
2. Use **Check connection** in Onboarding to inspect the configured application. **Connect events** enables both subscriptions for the displayed URL and preserves existing subscriptions. If another URL is configured, review it in Discord first. For manual setup, set the application's **Webhook Events URL** to the deployed public origin followed by /discord/events. Subscribe to **Application Authorized** for installer identification and **Application Deauthorized** to cancel the revoking user's outstanding setup requests. Revocation does not prove the bot left a server. Confirm Discord accepts the signed ping. This endpoint is separate from the interactions endpoint. A staging and production installation should not compete for the same webhook URL.
3. In **Onboarding → Message & delivery**, preview the template. Use **Test DM** and verify the displayed primary administrator name and ID. Select a server you manage with the bot installed to test its real Channel & roles link, or keep the sample server for the general dashboard. Both options send the draft only to the primary administrator. Confirm the actual DM and dashboard link in Discord. Check that a second test shows the previous send warning.
4. In an unconfigured server, the installer or owner can use the private /help response to request one DM within seven days or cancel a pending request. The automatic choices appear only when enabled by the primary administrator. Test-environment servers cannot receive live onboarding messages.
5. Refresh **Servers → Pending requests**. Review the installer or owner, displayed ID, permission state, preview and previous deliveries. Resolve unknown attribution before contacting anyone. Enable manual delivery and save only when ready. Saving does not send anything.

## Automatic delivery

In **Message & delivery**, edit and test the Welcome DM and Incomplete setup reminder templates separately. Save the desired switches and reminder delay (5 minutes to 6 days, initially 24 hours). Turning a type off cancels pending requests for that type. Changing the delay only affects new requests.

Users can request each message independently beside Invite Bot in Server Manager. Install within one hour using the same Discord account. A matching signed authorization starts the timer. An installation alone never sends a DM. On installed servers, eligible users can also use /help to request the enabled options or cancel before delivery.

The existing minute schedule processes up to four due requests per tick. Welcome messages are eligible on the next tick. Verification failures defer for five minutes and requests expire one hour after their due time. Delivery checks include the current installation, management rights, duplicate attempts and channel status. Choosing a channel stops pending automatic messages. History shows pending requests and attempted deliveries. Automatic attempts never retry a message POST.

## Delivery checks

A recorded install event or a matching bot-add audit entry near the bot's current join time can identify the installer. Audit lookup depends on existing access and available records. When identification fails, a verified owner can still request a message independently. A manager who is neither verified contact cannot receive one.

A live attempt consumes the one-time request even if Discord blocks it. A repeat needs a new request. An accepted or uncertain attempt on the same server or for the same person also requires explicit acknowledgment. A pending attempt may have reached Discord if the application stopped before recording the outcome. Check before retrying. No failure posts in a server or contacts a different person.

To pause all new live dispatches, turn off all three switches in Message & delivery and save. Previously accepted DMs cannot be recalled by pausing. The history retains timestamps, recipient names, IDs and results until deleted. It does not record message bodies or read receipts.

See [Discord webhook events](https://docs.discord.com/developers/events/webhook-events) and [Discord Developer Policy](https://support-dev.discord.com/hc/en-us/articles/8563934450327-Discord-Developer-Policy).
