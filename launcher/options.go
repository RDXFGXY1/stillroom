package main

type windowOptions struct {
	web                        *webUpdates
	AutoOpen, StartHidden      bool
	Executable, ExplicitAssets string
	Port                       int
}
