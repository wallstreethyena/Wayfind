# iPhone Safari regression check

Run on a Mac with Xcode, an iOS 26 simulator runtime, and Node.

```sh
BASE=https://www.gowayfind.com npm run test:mobile:safari
```

Set `BASE` to the deployment you want to verify. The deployment must serve the 2026 New Year’s guide with the Waterside listing and working Apple Maps. The test uses a disposable iPhone 17 simulator and leaves your existing Safari tabs alone.

Safari refreshes the shared Sarasota and Bradenton link, verifies both filters, taps the Waterside pin, and opens the organizer’s page. It returns through Safari’s tab overview and checks both selections again. Either filter resetting fails the command.

Run this alongside the mobile regression checks on macOS. It requires a running deployment and the dated organizer listing, so the Linux guard suite runs independently.
