import { useState, useEffect, useCallback, useRef } from 'react'

const GAME_WIDTH = 400
const GAME_HEIGHT = 500
const PADDLE_WIDTH = 80
const PADDLE_HEIGHT = 12
const BALL_SIZE = 16
const BRICK_WIDTH = 45
const BRICK_HEIGHT = 20
const BRICK_ROWS = 6
const BRICK_COLS = 8
const BALL_SPEED = 4

// Brick colors for different rows
const BRICK_COLORS = [
  'bg-red-500',
  'bg-orange-500', 
  'bg-yellow-500',
  'bg-green-500',
  'bg-blue-500',
  'bg-purple-500'
]

function App() {
  const [gameStarted, setGameStarted] = useState(false)
  const [gameActive, setGameActive] = useState(false)
  const [score, setScore] = useState(0)
  const [lives, setLives] = useState(3)
  const [level, setLevel] = useState(1)
  const [paddlePosition, setPaddlePosition] = useState(GAME_WIDTH / 2 - PADDLE_WIDTH / 2)
  const [ballPosition, setBallPosition] = useState({ 
    x: GAME_WIDTH / 2 - BALL_SIZE / 2, 
    y: GAME_HEIGHT - 100 
  })
  const [ballVelocity, setBallVelocity] = useState({ x: BALL_SPEED, y: -BALL_SPEED })
  const [bricks, setBricks] = useState([])
  const [gameWon, setGameWon] = useState(false)
  const gameAreaRef = useRef(null)
  const animationRef = useRef(null)

  // Initialize bricks
  const initializeBricks = useCallback(() => {
    const newBricks = []
    for (let row = 0; row < BRICK_ROWS; row++) {
      for (let col = 0; col < BRICK_COLS; col++) {
        newBricks.push({
          id: `${row}-${col}`,
          x: col * (BRICK_WIDTH + 2) + 10,
          y: row * (BRICK_HEIGHT + 2) + 50,
          width: BRICK_WIDTH,
          height: BRICK_HEIGHT,
          color: BRICK_COLORS[row],
          points: (BRICK_ROWS - row) * 10, // Higher rows = more points
          destroyed: false
        })
      }
    }
    return newBricks
  }, [])

  // Move paddle with mouse
  const handleMouseMove = useCallback((e) => {
    if (!gameActive || !gameAreaRef.current) return
    
    const rect = gameAreaRef.current.getBoundingClientRect()
    const mouseX = e.clientX - rect.left
    const newPosition = Math.max(0, Math.min(GAME_WIDTH - PADDLE_WIDTH, mouseX - PADDLE_WIDTH / 2))
    setPaddlePosition(newPosition)
  }, [gameActive])

  // Move paddle with keyboard
  const handleKeyPress = useCallback((e) => {
    if (!gameActive) return
    
    const moveDistance = 25
    
    if (e.key === 'ArrowLeft') {
      setPaddlePosition(prev => Math.max(0, prev - moveDistance))
    } else if (e.key === 'ArrowRight') {
      setPaddlePosition(prev => Math.min(GAME_WIDTH - PADDLE_WIDTH, prev + moveDistance))
    } else if (e.code === 'Space') {
      e.preventDefault()
      // Space can be used to start if ball is stuck
    }
  }, [gameActive])

  // Start game
  const startGame = () => {
    setGameStarted(true)
    setGameActive(true)
    setScore(0)
    setLives(3)
    setLevel(1)
    setGameWon(false)
    setPaddlePosition(GAME_WIDTH / 2 - PADDLE_WIDTH / 2)
    setBallPosition({ x: GAME_WIDTH / 2 - BALL_SIZE / 2, y: GAME_HEIGHT - 100 })
    setBallVelocity({ x: BALL_SPEED, y: -BALL_SPEED })
    setBricks(initializeBricks())
  }

  // End game
  const endGame = useCallback(() => {
    setGameActive(false)
  }, [])

  // Restart game
  const restartGame = () => {
    setGameStarted(false)
    setGameActive(false)
    setScore(0)
    setLives(3)
    setLevel(1)
    setGameWon(false)
    setPaddlePosition(GAME_WIDTH / 2 - PADDLE_WIDTH / 2)
    setBallPosition({ x: GAME_WIDTH / 2 - BALL_SIZE / 2, y: GAME_HEIGHT - 100 })
    setBallVelocity({ x: BALL_SPEED, y: -BALL_SPEED })
    setBricks([])
  }

  // Reset ball position
  const resetBall = useCallback(() => {
    setBallPosition({ x: GAME_WIDTH / 2 - BALL_SIZE / 2, y: GAME_HEIGHT - 100 })
    setBallVelocity({ x: BALL_SPEED * (Math.random() > 0.5 ? 1 : -1), y: -BALL_SPEED })
  }, [])

  // Check collision between ball and rectangle
  const checkCollision = (ballX, ballY, rectX, rectY, rectWidth, rectHeight) => {
    return ballX < rectX + rectWidth &&
           ballX + BALL_SIZE > rectX &&
           ballY < rectY + rectHeight &&
           ballY + BALL_SIZE > rectY
  }

  // Game physics and collision detection
  const updateGame = useCallback(() => {
    if (!gameActive) return

    setBallPosition(prev => {
      let newX = prev.x + ballVelocity.x
      let newY = prev.y + ballVelocity.y
      let newVelX = ballVelocity.x
      let newVelY = ballVelocity.y

      // Wall collisions
      if (newX <= 0 || newX >= GAME_WIDTH - BALL_SIZE) {
        newVelX = -newVelX
        newX = newX <= 0 ? 0 : GAME_WIDTH - BALL_SIZE
      }
      
      if (newY <= 0) {
        newVelY = -newVelY
        newY = 0
      }

      // Paddle collision
      const paddleY = GAME_HEIGHT - 30
      if (checkCollision(newX, newY, paddlePosition, paddleY, PADDLE_WIDTH, PADDLE_HEIGHT)) {
        if (newY + BALL_SIZE > paddleY && ballVelocity.y > 0) {
          newVelY = -Math.abs(newVelY)
          
          // Add angle based on where ball hits paddle
          const hitPos = (newX + BALL_SIZE / 2 - paddlePosition) / PADDLE_WIDTH
          const angle = (hitPos - 0.5) * 2 // -1 to 1
          newVelX = BALL_SPEED * angle * 1.5
          
          // Ensure minimum vertical speed
          if (Math.abs(newVelY) < BALL_SPEED * 0.5) {
            newVelY = -BALL_SPEED * 0.7
          }
        }
      }

      // Brick collisions
      setBricks(prevBricks => {
        const updatedBricks = [...prevBricks]
        let brickHit = false
        
        updatedBricks.forEach(brick => {
          if (!brick.destroyed && checkCollision(newX, newY, brick.x, brick.y, brick.width, brick.height)) {
            brick.destroyed = true
            brickHit = true
            
            // Determine collision side and bounce accordingly
            const ballCenterX = newX + BALL_SIZE / 2
            const ballCenterY = newY + BALL_SIZE / 2
            const brickCenterX = brick.x + brick.width / 2
            const brickCenterY = brick.y + brick.height / 2
            
            const deltaX = Math.abs(ballCenterX - brickCenterX)
            const deltaY = Math.abs(ballCenterY - brickCenterY)
            
            if (deltaX > deltaY) {
              newVelX = -newVelX // Hit from side
            } else {
              newVelY = -newVelY // Hit from top/bottom
            }
            
            // Update score
            setScore(prevScore => prevScore + brick.points)
          }
        })
        
        // Check if all bricks are destroyed
        const remainingBricks = updatedBricks.filter(brick => !brick.destroyed)
        if (remainingBricks.length === 0) {
          setGameWon(true)
          setGameActive(false)
        }
        
        return updatedBricks
      })

      // Ball falls below paddle (lose life)
      if (newY > GAME_HEIGHT) {
        setLives(prevLives => {
          const newLives = prevLives - 1
          if (newLives <= 0) {
            endGame()
          } else {
            // Reset ball position after a short delay
            setTimeout(resetBall, 1000)
          }
          return newLives
        })
        return prev // Don't update position if ball is lost
      }

      // Update ball velocity
      setBallVelocity({ x: newVelX, y: newVelY })
      
      return { x: newX, y: newY }
    })
  }, [gameActive, ballVelocity, paddlePosition, endGame, resetBall])

  // Game loop
  useEffect(() => {
    if (gameActive) {
      const gameLoop = () => {
        updateGame()
        animationRef.current = requestAnimationFrame(gameLoop)
      }
      animationRef.current = requestAnimationFrame(gameLoop)
    }
    
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
    }
  }, [gameActive, updateGame])

  // Event listeners
  useEffect(() => {
    window.addEventListener('keydown', handleKeyPress)
    return () => window.removeEventListener('keydown', handleKeyPress)
  }, [handleKeyPress])

  return (
    <div className="min-h-screen bg-gradient-to-b from-purple-600 to-blue-800 flex flex-col items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl p-6 max-w-lg w-full">
        {/* Header */}
        <div className="text-center mb-4">
          <h1 className="text-3xl font-bold text-gray-800 mb-2">🏓 Ball Bounce</h1>
          
          {/* Game Stats */}
          <div className="flex justify-between items-center mb-4">
            <div className="bg-green-100 px-3 py-2 rounded-lg">
              <p className="text-sm text-green-600 font-semibold">Score</p>
              <p className="text-xl font-bold text-green-800">{score}</p>
            </div>
            
            <div className="bg-red-100 px-3 py-2 rounded-lg">
              <p className="text-sm text-red-600 font-semibold">Lives</p>
              <p className="text-xl font-bold text-red-800">{'❤️'.repeat(lives)}</p>
            </div>
            
            <div className="bg-blue-100 px-3 py-2 rounded-lg">
              <p className="text-sm text-blue-600 font-semibold">Level</p>
              <p className="text-xl font-bold text-blue-800">{level}</p>
            </div>
          </div>
        </div>

        {/* Game Controls */}
        {!gameStarted && (
          <div className="text-center mb-6">
            <button
              onClick={startGame}
              className="bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 px-6 rounded-lg transition-colors"
            >
              Start Game
            </button>
            <p className="text-gray-600 mt-2 text-sm">Use mouse or arrow keys to move paddle</p>
          </div>
        )}

        {gameStarted && !gameActive && !gameWon && (
          <div className="text-center mb-6">
            <p className="text-xl font-bold text-red-600 mb-2">Game Over!</p>
            <p className="text-lg text-gray-600 mb-4">Final Score: {score}</p>
            <button
              onClick={restartGame}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-6 rounded-lg transition-colors"
            >
              Play Again
            </button>
          </div>
        )}

        {gameWon && (
          <div className="text-center mb-6">
            <p className="text-xl font-bold text-green-600 mb-2">🎉 You Won! 🎉</p>
            <p className="text-lg text-gray-600 mb-4">Final Score: {score}</p>
            <button
              onClick={restartGame}
              className="bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-6 rounded-lg transition-colors"
            >
              Play Again
            </button>
          </div>
        )}

        {/* Game Area */}
        <div className="relative mx-auto" style={{ width: GAME_WIDTH, height: GAME_HEIGHT }}>
          <div
            ref={gameAreaRef}
            onMouseMove={handleMouseMove}
            className="w-full h-full bg-gradient-to-b from-gray-900 to-gray-800 border-4 border-gray-600 rounded-lg relative overflow-hidden cursor-none"
            style={{ width: GAME_WIDTH, height: GAME_HEIGHT }}
          >
            {/* Bricks */}
            {bricks.map(brick => (
              !brick.destroyed && (
                <div
                  key={brick.id}
                  className={`absolute ${brick.color} border border-gray-300 rounded-sm shadow-sm`}
                  style={{
                    left: brick.x,
                    top: brick.y,
                    width: brick.width,
                    height: brick.height,
                  }}
                />
              )
            ))}

            {/* Ball */}
            {gameActive && (
              <div
                className="absolute bg-gradient-to-br from-white to-gray-300 rounded-full border-2 border-gray-400 shadow-lg"
                style={{
                  left: ballPosition.x,
                  top: ballPosition.y,
                  width: BALL_SIZE,
                  height: BALL_SIZE,
                }}
              />
            )}

            {/* Paddle */}
            {gameActive && (
              <div
                className="absolute bg-gradient-to-b from-blue-400 to-blue-600 rounded-full border-2 border-blue-800 shadow-lg"
                style={{
                  left: paddlePosition,
                  bottom: 30,
                  width: PADDLE_WIDTH,
                  height: PADDLE_HEIGHT,
                }}
              />
            )}

            {/* Game instructions overlay */}
            {gameActive && score === 0 && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="bg-black bg-opacity-70 text-white px-4 py-2 rounded-lg text-center">
                  <p className="font-bold">Move paddle to bounce the ball!</p>
                  <p className="text-sm">Break all bricks to win</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Game Info */}
        <div className="mt-4 text-center">
          <p className="text-gray-600 text-sm mb-2">
            {gameActive 
              ? `Bricks remaining: ${bricks.filter(b => !b.destroyed).length}` 
              : "🧱 Break all bricks to win • 🏓 Don't let the ball fall"
            }
          </p>
          
          {gameActive && (
            <div className="bg-yellow-100 px-3 py-1 rounded-lg inline-block">
              <p className="text-yellow-800 text-sm">
                Higher bricks = More points • Use paddle edges for angles
              </p>
            </div>
          )}
        </div>

        {/* Controls Help */}
        <div className="mt-3 text-center text-xs text-gray-500">
          🖱️ Mouse or ⬅️➡️ Arrow keys to move paddle
        </div>
      </div>
    </div>
  )
}

export default App