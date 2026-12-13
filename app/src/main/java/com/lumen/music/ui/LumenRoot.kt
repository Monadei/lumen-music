@file:OptIn(androidx.compose.material3.ExperimentalMaterial3Api::class)

package com.lumen.music.ui

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.Crossfade
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutLinearInEasing
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Explore
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.LibraryMusic
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Explore
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.LibraryMusic
import androidx.compose.material.icons.rounded.PlaylistAdd
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material3.BottomSheetDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.lumen.music.domain.model.Track
import com.lumen.music.ui.components.LumenBackground
import com.lumen.music.ui.components.LumenSplashScreen
import com.lumen.music.ui.components.MiniPlayer
import com.lumen.music.ui.components.StaggeredEntrance
import com.lumen.music.ui.components.bouncyClickable
import com.lumen.music.ui.explore.ExploreScreen
import com.lumen.music.ui.home.HomeScreen
import com.lumen.music.ui.library.LibraryScreen
import com.lumen.music.ui.library.PlaylistDetailScreen
import com.lumen.music.ui.player.PlayerScreen
import com.lumen.music.ui.search.SearchScreen
import com.lumen.music.ui.settings.SettingsScreen
import com.lumen.music.ui.theme.LocalLiquidGlass
import com.lumen.music.ui.theme.LumenAqua
import com.lumen.music.ui.theme.LumenCream
import com.lumen.music.ui.theme.LumenInk
import com.lumen.music.ui.theme.LumenMuted
import com.lumen.music.ui.theme.LumenText
import com.lumen.music.ui.theme.liquidGlass

private const val PERMISSION_STORE = "lumen_permissions"
private const val PERMISSION_ASKED = "asked_once"

@Composable
fun LumenRoot() {
    val mainViewModel: MainViewModel = hiltViewModel()
    val isLoading by mainViewModel.isLoading.collectAsStateWithLifecycle()
    val glassEnabled by mainViewModel.liquidGlass.collectAsStateWithLifecycle()

    CompositionLocalProvider(LocalLiquidGlass provides glassEnabled) {
        Box(modifier = Modifier.fillMaxSize()) {
            LumenBackground()
            Crossfade(
                targetState = isLoading,
                animationSpec = tween(durationMillis = 450),
                label = "lumen-root"
            ) { loading ->
                if (loading) {
                    LumenSplashScreen()
                } else {
                    MainNavigation(mainViewModel)
                }
            }
        }
    }
}

@Composable
private fun MainNavigation(mainViewModel: MainViewModel) {
    val context = LocalContext.current
    val navController = rememberNavController()
    val playback by mainViewModel.playback.collectAsStateWithLifecycle()
    val favoriteKeys by mainViewModel.favoriteKeys.collectAsStateWithLifecycle()
    val playlists by mainViewModel.playlists.collectAsStateWithLifecycle()
    val backStackEntry by navController.currentBackStackEntryAsState()
    val currentRoute = backStackEntry?.destination?.route
    var createOpen by remember { mutableStateOf(false) }
    var playerOpen by remember { mutableStateOf(false) }

    val permissionStore = remember(context) {
        context.getSharedPreferences(PERMISSION_STORE, Context.MODE_PRIVATE)
    }

    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) {
        val granted = context.hasAudioPermission()
        permissionStore.edit().putBoolean(PERMISSION_ASKED, true).apply()
        if (granted) mainViewModel.scanLocal()
    }

    LaunchedEffect(Unit) {
        if (!context.hasAudioPermission() &&
            !permissionStore.getBoolean(PERMISSION_ASKED, false)
        ) {
            permissionStore.edit().putBoolean(PERMISSION_ASKED, true).apply()
            permissionLauncher.launch(requiredPermissions())
        }
    }

    val requestScan: () -> Unit = {
        if (context.hasAudioPermission()) {
            mainViewModel.scanLocal()
        } else {
            permissionLauncher.launch(requiredPermissions())
        }
    }

    val openPlayer: () -> Unit = { playerOpen = true }

    val showChrome = !playerOpen && (
        currentRoute == Routes.HOME ||
            currentRoute == Routes.SEARCH ||
            currentRoute == Routes.LIBRARY ||
            currentRoute == Routes.PLAYLIST ||
            currentRoute == Routes.EXPLORE ||
            currentRoute == Routes.SETTINGS
        )

    val progress = if (playback.durationMs > 0) {
        (playback.positionMs.toFloat() / playback.durationMs).coerceIn(0f, 1f)
    } else {
        0f
    }

    var lastTrack by remember { mutableStateOf<Track?>(null) }
    LaunchedEffect(playback.currentTrack) {
        playback.currentTrack?.let { lastTrack = it }
    }

    Box(modifier = Modifier.fillMaxSize()) {
    Scaffold(
        modifier = Modifier.fillMaxSize(),
        containerColor = Color.Transparent,
        bottomBar = {
            AnimatedVisibility(
                visible = showChrome,
                enter = slideInVertically(
                    animationSpec = spring(dampingRatio = 0.9f, stiffness = 420f),
                    initialOffsetY = { it }
                ) + fadeIn(tween(durationMillis = 220)),
                exit = slideOutVertically(
                    animationSpec = tween(durationMillis = 240, easing = FastOutLinearInEasing),
                    targetOffsetY = { it }
                ) + fadeOut(tween(durationMillis = 160))
            ) {
                Column {
                    AnimatedVisibility(
                        visible = playback.currentTrack != null,
                        enter = slideInVertically(
                            animationSpec = spring(dampingRatio = 0.85f, stiffness = 500f),
                            initialOffsetY = { it }
                        ) + fadeIn(tween(durationMillis = 240)),
                        exit = slideOutVertically(
                            animationSpec = tween(durationMillis = 200),
                            targetOffsetY = { it }
                        ) + fadeOut(tween(durationMillis = 140))
                    ) {
                        val track = playback.currentTrack ?: lastTrack
                        if (track != null) {
                            Box(
                                modifier = Modifier.padding(
                                    start = 14.dp,
                                    end = 14.dp,
                                    top = 5.dp,
                                    bottom = 4.dp
                                )
                            ) {
                                MiniPlayer(
                                    track = track,
                                    isPlaying = playback.isPlaying,
                                    isFavorite = track.key in favoriteKeys,
                                    progress = progress,
                                    onOpen = openPlayer,
                                    onPlayPause = mainViewModel::playPause,
                                    onFavorite = { mainViewModel.toggleFavorite(track) },
                                    onNext = mainViewModel::next,
                                    onPrevious = mainViewModel::previous
                                )
                            }
                        }
                    }
                    LumenNavigationBar(
                        currentRoute = currentRoute,
                        onNavigate = { route ->
                            navController.navigate(route) {
                                popUpTo(navController.graph.findStartDestination().id) {
                                    saveState = true
                                }
                                launchSingleTop = true
                                restoreState = true
                            }
                        }
                    )
                }
            }
        }
    ) { innerPadding ->
        NavHost(
            navController = navController,
            startDestination = Routes.HOME,
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding),
            enterTransition = {
                fadeIn(tween(durationMillis = 220)) + scaleIn(
                    initialScale = 0.99f,
                    animationSpec = tween(durationMillis = 260)
                )
            },
            exitTransition = { fadeOut(tween(durationMillis = 160)) },
            popEnterTransition = { fadeIn(tween(durationMillis = 220)) },
            popExitTransition = { fadeOut(tween(durationMillis = 160)) }
        ) {
            composable(Routes.HOME) {
                HomeScreen(
                    viewModel = mainViewModel,
                    onOpenSettings = { navController.navigate(Routes.SETTINGS) },
                    onRequestScan = requestScan,
                    onOpenPlaylist = { id -> navController.navigate(Routes.playlist(id)) }
                )
            }
            composable(Routes.SEARCH) {
                SearchScreen(
                    mainViewModel = mainViewModel,
                    onOpenSettings = { navController.navigate(Routes.SETTINGS) }
                )
            }
            composable(Routes.LIBRARY) {
                LibraryScreen(
                    viewModel = mainViewModel,
                    onOpenPlaylist = { id -> navController.navigate(Routes.playlist(id)) },
                    onOpenSearch = {
                        navController.navigate(Routes.SEARCH) {
                            launchSingleTop = true
                        }
                    },
                    onRequestScan = requestScan
                )
            }
            composable(Routes.EXPLORE) {
                ExploreScreen(
                    viewModel = mainViewModel,
                    onOpenSearch = { navController.navigate(Routes.SEARCH) },
                    onOpenLibrary = { navController.navigate(Routes.LIBRARY) },
                    onOpenSettings = { navController.navigate(Routes.SETTINGS) }
                )
            }
            composable(
                route = Routes.SETTINGS,
                enterTransition = {
                    slideInHorizontally(
                        animationSpec = tween(durationMillis = 280),
                        initialOffsetX = { it }
                    ) + fadeIn(tween(durationMillis = 200))
                },
                popExitTransition = {
                    slideOutHorizontally(
                        animationSpec = tween(durationMillis = 240),
                        targetOffsetX = { it }
                    ) + fadeOut(tween(durationMillis = 160))
                }
            ) {
                SettingsScreen(
                    mainViewModel = mainViewModel,
                    onBack = { navController.popBackStack() },
                    onRequestScan = requestScan
                )
            }
            composable(
                route = Routes.PLAYLIST,
                arguments = listOf(navArgument("playlistId") { type = NavType.LongType }),
                enterTransition = {
                    slideInHorizontally(
                        animationSpec = tween(durationMillis = 280),
                        initialOffsetX = { it }
                    ) + fadeIn(tween(durationMillis = 200))
                },
                popExitTransition = {
                    slideOutHorizontally(
                        animationSpec = tween(durationMillis = 240),
                        targetOffsetX = { it }
                    ) + fadeOut(tween(durationMillis = 160))
                }
            ) { entry ->
                PlaylistDetailScreen(
                    viewModel = mainViewModel,
                    playlistId = entry.arguments?.getLong("playlistId") ?: 0L,
                    onBack = { navController.popBackStack() }
                )
            }
        }
    }

        AnimatedVisibility(
            visible = playerOpen,
            enter = slideInVertically(
                animationSpec = spring(dampingRatio = 0.9f, stiffness = 420f),
                initialOffsetY = { it }
            ) + fadeIn(tween(durationMillis = 180)),
            exit = slideOutVertically(
                animationSpec = tween(durationMillis = 260, easing = FastOutLinearInEasing),
                targetOffsetY = { it }
            ) + fadeOut(tween(durationMillis = 160))
        ) {
            PlayerScreen(onBack = { playerOpen = false })
        }
    }

    if (createOpen) {
        ModalBottomSheet(
            onDismissRequest = { createOpen = false },
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
            containerColor = Color(0xFF282828),
            dragHandle = {
                BottomSheetDefaults.DragHandle(
                    color = Color.White.copy(alpha = 0.28f)
                )
            }
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp)
                    .navigationBarsPadding()
                    .padding(bottom = 10.dp)
            ) {
                Text(
                    text = "Создать",
                    style = MaterialTheme.typography.headlineMedium,
                    color = LumenText,
                    modifier = Modifier.padding(bottom = 8.dp)
                )
                StaggeredEntrance(index = 0) {
                    CreateAction(
                        icon = Icons.Rounded.PlaylistAdd,
                        title = "Плейлист",
                        subtitle = "Собери плейлист из локальных треков",
                        onClick = {
                            createOpen = false
                            val name = "Мой плейлист ${playlists.size + 1}"
                            mainViewModel.createPlaylist(name) { id ->
                                navController.navigate(Routes.playlist(id))
                            }
                        }
                    )
                }
                StaggeredEntrance(index = 1) {
                    CreateAction(
                        icon = Icons.Rounded.Refresh,
                        title = "Сканировать музыку",
                        subtitle = "Найти новые файлы на устройстве",
                        onClick = {
                            createOpen = false
                            requestScan()
                        }
                    )
                }
                StaggeredEntrance(index = 2) {
                    CreateAction(
                        icon = Icons.Rounded.Settings,
                        title = "Настройки",
                        subtitle = "Волна, папки, тексты и приватность",
                        onClick = {
                            createOpen = false
                            navController.navigate(Routes.SETTINGS)
                        }
                    )
                }
            }
        }
    }
}

@Composable
private fun CreateAction(
    icon: ImageVector,
    title: String,
    subtitle: String,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(MaterialTheme.shapes.small)
            .bouncyClickable(pressedScale = 0.97f, onClick = onClick)
            .padding(vertical = 10.dp, horizontal = 4.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier
                .size(48.dp)
                .clip(CircleShape)
                .background(Color(0xFF3E3E3E)),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = LumenText,
                modifier = Modifier.size(24.dp)
            )
        }
        Spacer(Modifier.width(15.dp))
        Column {
            Text(
                text = title,
                style = MaterialTheme.typography.titleMedium,
                color = LumenText
            )
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodyMedium,
                color = LumenMuted
            )
        }
    }
}

@Composable
private fun LumenNavigationBar(
    currentRoute: String?,
    onNavigate: (String) -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .padding(start = 10.dp, end = 10.dp, bottom = 6.dp, top = 2.dp)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(72.dp)
                .shadow(18.dp, RoundedCornerShape(30.dp), clip = false)
                .liquidGlass(RoundedCornerShape(30.dp))
                .padding(horizontal = 4.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            LumenNavItem(
                label = "Главная",
                icon = Icons.Outlined.Home,
                selectedIcon = Icons.Rounded.Home,
                selected = currentRoute == Routes.HOME,
                onClick = { onNavigate(Routes.HOME) }
            )
            LumenNavItem(
                label = "Поиск",
                icon = Icons.Outlined.Search,
                selectedIcon = Icons.Rounded.Search,
                selected = currentRoute == Routes.SEARCH,
                onClick = { onNavigate(Routes.SEARCH) }
            )
            LumenNavItem(
                label = "Медиатека",
                icon = Icons.Outlined.LibraryMusic,
                selectedIcon = Icons.Rounded.LibraryMusic,
                selected = currentRoute == Routes.LIBRARY || currentRoute == Routes.PLAYLIST,
                onClick = { onNavigate(Routes.LIBRARY) }
            )
            LumenNavItem(
                label = "Обзор",
                icon = Icons.Outlined.Explore,
                selectedIcon = Icons.Rounded.Explore,
                selected = currentRoute == Routes.EXPLORE,
                onClick = { onNavigate(Routes.EXPLORE) }
            )
        }
    }
}

@Composable
private fun RowScope.LumenNavItem(
    label: String,
    icon: ImageVector,
    selectedIcon: ImageVector,
    selected: Boolean,
    onClick: () -> Unit
) {
    val iconScale = remember { Animatable(1f) }
    LaunchedEffect(selected) {
        if (selected) {
            iconScale.animateTo(
                targetValue = 1.14f,
                animationSpec = spring(dampingRatio = 0.35f, stiffness = 720f)
            )
            iconScale.animateTo(
                targetValue = 1f,
                animationSpec = spring(dampingRatio = 0.55f, stiffness = 520f)
            )
        }
    }
    val pillColor by animateColorAsState(
        targetValue = if (selected) LumenCream else Color.Transparent,
        animationSpec = tween(durationMillis = 200),
        label = "nav-pill"
    )
    val iconTint by animateColorAsState(
        targetValue = if (selected) LumenInk else LumenMuted,
        animationSpec = tween(durationMillis = 180),
        label = "nav-icon"
    )
    val labelColor by animateColorAsState(
        targetValue = if (selected) LumenCream else LumenMuted,
        animationSpec = tween(durationMillis = 180),
        label = "nav-label"
    )
    Column(
        modifier = Modifier
            .weight(1f)
            .bouncyClickable(pressedScale = 1f, onClick = onClick)
            .padding(vertical = 4.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Box(
            modifier = Modifier
                .size(42.dp)
                .graphicsLayer {
                    scaleX = iconScale.value
                    scaleY = iconScale.value
                }
                .clip(CircleShape)
                .background(pillColor),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = if (selected) selectedIcon else icon,
                contentDescription = label,
                tint = iconTint,
                modifier = Modifier.size(24.dp)
            )
        }
        Spacer(Modifier.height(2.dp))
        Text(
            text = label,
            color = labelColor,
            fontSize = 10.5.sp,
            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
            maxLines = 1,
            overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis
        )
    }
}

private fun Context.hasAudioPermission(): Boolean {
    val permission = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        Manifest.permission.READ_MEDIA_AUDIO
    } else {
        Manifest.permission.READ_EXTERNAL_STORAGE
    }
    return ContextCompat.checkSelfPermission(this, permission) == PackageManager.PERMISSION_GRANTED
}

private fun requiredPermissions(): Array<String> = buildList {
    add(
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            Manifest.permission.READ_MEDIA_AUDIO
        } else {
            Manifest.permission.READ_EXTERNAL_STORAGE
        }
    )
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        add(Manifest.permission.POST_NOTIFICATIONS)
    }
}.toTypedArray()
