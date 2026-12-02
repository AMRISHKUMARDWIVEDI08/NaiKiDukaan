// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title NaiKiDukaanTreasury
/// @notice Push-only payout vault for Arc Testnet (chain ID 5042002).
/// @dev Native USDC and its ERC-20 view share a pool. All balance checks and
///      payouts use only the 6-decimal ERC-20 view, never native balance math.
contract NaiKiDukaanTreasury is ReentrancyGuard {
    using SafeERC20 for IERC20;

    /// @notice USDC's ERC-20 interface, used for all USDC accounting.
    IERC20 public immutable usdc;

    /// @notice Permanent payout destination and sole withdrawal authority.
    address public immutable treasury;

    error ZeroAddress();
    error Unauthorized();
    error ZeroAmount();
    error EmptyBalance();
    error InsufficientBalance(uint256 available, uint256 requested);
    error CannotRescueUSDC();

    /// @notice Native receipt notification; amount is raw native msg.value
    ///         (18 decimals), not a 6-decimal ERC-20 accounting amount.
    event Received(address indexed from, uint256 amount);
    /// @notice Entire USDC balance swept; amount uses 6 decimals.
    event Swept(address indexed caller, address indexed treasury, uint256 amount);
    /// @notice USDC paid to a recipient; amount uses 6 decimals.
    event Withdrawn(address indexed to, uint256 amount);
    /// @notice An unrelated token recovered; amount uses that token's units.
    event TokenRescued(IERC20 indexed token, address indexed to, uint256 amount);

    modifier onlyTreasury() {
        if (msg.sender != treasury) revert Unauthorized();
        _;
    }

    /// @param usdc_ Arc Testnet USDC: 0x3600000000000000000000000000000000000000.
    /// @param treasury_ Shop treasury: 0xec6dd2224C75e2FC56462D56230a14106d6762fE.
    constructor(address usdc_, address treasury_) {
        if (usdc_ == address(0) || treasury_ == address(0)) revert ZeroAddress();
        usdc = IERC20(usdc_);
        treasury = treasury_;
    }

    /// @notice Accept native USDC without maintaining separate native accounting.
    receive() external payable {
        emit Received(msg.sender, msg.value);
    }

    /// @notice Anyone may push the full USDC balance to the permanent treasury.
    function sweep() external nonReentrant {
        uint256 amount = usdc.balanceOf(address(this));
        if (amount == 0) revert EmptyBalance();
        usdc.safeTransfer(treasury, amount);
        emit Swept(msg.sender, treasury, amount);
    }

    /// @notice Pay USDC to a recipient, authorized only by the treasury.
    /// @param to Non-zero recipient address.
    /// @param amount Non-zero amount in USDC's 6-decimal ERC-20 units.
    function withdraw(address to, uint256 amount) external onlyTreasury nonReentrant {
        if (to == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();
        uint256 available = usdc.balanceOf(address(this));
        if (amount > available) revert InsufficientBalance(available, amount);
        usdc.safeTransfer(to, amount);
        emit Withdrawn(to, amount);
    }

    /// @notice Recover accidentally sent tokens other than the configured USDC.
    /// @param token Non-zero ERC-20 token distinct from USDC.
    /// @param to Non-zero recipient address.
    /// @param amount Non-zero amount in the rescued token's smallest units.
    function rescueToken(IERC20 token, address to, uint256 amount) external onlyTreasury nonReentrant {
        if (address(token) == address(usdc)) revert CannotRescueUSDC();
        if (address(token) == address(0) || to == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();
        token.safeTransfer(to, amount);
        emit TokenRescued(token, to, amount);
    }

    /// @notice Return the vault's USDC balance in 6-decimal ERC-20 units.
    function balance() external view returns (uint256) {
        return usdc.balanceOf(address(this));
    }
}
