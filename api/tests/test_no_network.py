import socket

import pytest
import pytest_socket


@pytest.mark.allow_hosts(["127.0.0.1", "::1"])
def test_the_live_tests_cannot_reach_the_internet() -> None:
    with pytest.raises(pytest_socket.SocketConnectBlockedError):
        socket.create_connection(("8.8.8.8", 53), timeout=1)
