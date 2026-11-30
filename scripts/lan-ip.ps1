# Prints this PC's preferred LAN IPv4 address (adapter with a default gateway and the lowest metric).
$cfg = Get-NetIPConfiguration |
  Where-Object { $_.IPv4DefaultGateway -ne $null -and $_.NetAdapter.Status -eq 'Up' } |
  Sort-Object { $_.NetIPv4Interface.InterfaceMetric } | Select-Object -First 1
if ($cfg) { $cfg.IPv4Address.IPAddress } else { 'localhost' }
