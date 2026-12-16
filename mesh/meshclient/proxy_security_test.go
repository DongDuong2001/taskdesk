package meshclient

import "testing"

func TestRewriteLocationRequiresOriginBoundary(t *testing.T) {
	origin := "http://server.mesh:5270"
	self := "http://127.0.0.1:51234"
	host := "server.mesh"
	localPort := "51234"

	if got := rewriteLocation("http://server.mesh:5270/tasks?a=1", origin, self, host, localPort); got != "http://127.0.0.1:51234/tasks?a=1" {
		t.Fatalf("expected same-origin redirect rewrite, got %q", got)
	}
	if got := rewriteLocation("http://server.mesh:5270.evil.example.com/phish", origin, self, host, localPort); got != "" {
		t.Fatalf("expected lookalike domain not to rewrite, got %q", got)
	}
	if got := rewriteLocation("http://server.mesh:5270@evil.example.com/phish", origin, self, host, localPort); got != "" {
		t.Fatalf("expected userinfo host confusion not to rewrite, got %q", got)
	}
}
