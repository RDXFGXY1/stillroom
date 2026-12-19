package main

import (
	"flag"
	"fmt"
	"os"
	"os/signal"
)

func main() {
	assets := flag.String("assets", "", "folder containing index.html (normally detected next to the launcher)")
	port := flag.Int("port", defaultPort, "local port; keep the default to keep the same browser workspace")
	headless := flag.Bool("headless", false, "run without the launcher window")
	noBrowser := flag.Bool("no-browser", false, "do not automatically open the browser")
	startHidden := flag.Bool("start-hidden", false, "start quietly in the tray without opening the browser")
	applyUpdate := flag.String("apply-update", "", "internal update installer plan")
	flag.Parse()
	if *applyUpdate != "" {
		if runUpdateHelper(*applyUpdate) != nil {
			os.Exit(1)
		}
		return
	}
	if *port < 1 || *port > 65535 {
		showError("Choose a port between 1 and 65535.")
		os.Exit(1)
	}
	executable, err := os.Executable()
	if err != nil {
		showError(err.Error())
		os.Exit(1)
	}
	if updateInProgress(executable) {
		if !*startHidden {
			showError("Stillroom is installing an update. It will reopen shortly.")
		}
		return
	}
	folder, err := findAssets(*assets, executable)
	if err != nil {
		showError(err.Error())
		os.Exit(1)
	}
	local, err := startServer(folder, *port, *assets == "" && !*headless)
	if err != nil {
		if runningAt(addressFor(*port)) {
			if !*noBrowser && !*startHidden {
				if err := openBrowser(addressFor(*port) + "/#timer"); err != nil {
					showError(err.Error())
				}
			}
			if !*startHidden && !*headless {
				if err := activateWindow(); err != nil {
					showError(err.Error())
					os.Exit(1)
				}
			}
			return
		}
		showError(fmt.Sprintf("Stillroom could not start at %s. Another app may be using this port. Close the conflicting app and try again.\n\n%s", addressFor(*port), err))
		os.Exit(1)
	}
	defer local.close()
	open := func() {
		if err := openBrowser(local.URL + "/#timer"); err != nil {
			showError(err.Error() + "\n\nYou can open " + local.URL + " in your browser instead.")
		}
	}
	if *headless {
		if !*noBrowser && !*startHidden {
			open()
		}
		interrupt := make(chan os.Signal, 1)
		signal.Notify(interrupt, os.Interrupt)
		defer signal.Stop(interrupt)
		select {
		case <-interrupt:
		case err := <-local.done:
			if err != nil {
				showError(err.Error())
			}
		}
		return
	}
	explicitAssets := ""
	if *assets != "" {
		explicitAssets = folder
	}
	runWindow(local.URL, folder, open, windowOptions{web: local.web, AutoOpen: !*noBrowser && !*startHidden, StartHidden: *startHidden, Executable: executable, ExplicitAssets: explicitAssets, Port: *port})
}
