const express = require("express");
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const session = require("express-session");
const multer = require("multer");
const moment = require("moment"); // 👈 correct place

const User = require("./models/User");
const Post = require("./models/Post");

const app = express();

mongoose.connect("mongodb://127.0.0.1:27017/blogapp");

app.set("view engine", "ejs");
app.use(express.urlencoded({ extended: true }));
app.use(express.static("public"));

app.use(session({
  secret: "secretkey",
  resave: false,
  saveUninitialized: true
}));

// multer
const storage = multer.diskStorage({
  destination: function(req,file,cb){
    cb(null,"public/uploads");
  },
  filename: function(req,file,cb){
    cb(null, Date.now()+"-"+file.originalname);
  }
});
const upload = multer({ storage });

// middleware
function isLoggedIn(req,res,next){
  if(!req.session.user) return res.redirect("/login");
  next();
}

// ================= ROUTES =================

// register
app.get("/register",(req,res)=>{
  res.render("register");
});

app.post("/register", async(req,res)=>{
  const {username,email,password} = req.body;
  const hash = await bcrypt.hash(password,10);
  await User.create({username,email,password:hash});
  res.redirect("/login");
});

// login
app.get("/login",(req,res)=>{
  res.render("login");
});

app.post("/login", async(req,res)=>{
  const user = await User.findOne({email:req.body.email});
  if(!user) return res.send("User not found");

  const match = await bcrypt.compare(req.body.password, user.password);
  if(!match) return res.send("Wrong password");

  req.session.user = user;
  res.redirect("/feed");
});

// upload page
app.get("/upload", isLoggedIn, (req,res)=>{
  res.render("upload");
});

// upload post
app.post("/upload", isLoggedIn, upload.single("image"), async(req,res)=>{
  await Post.create({
    image: req.file.filename,
    caption: req.body.caption,
    user: req.session.user._id
  });
  res.redirect("/feed");
});

// feed
app.get("/feed", isLoggedIn, async(req,res)=>{
  const posts = await Post.find()
    .populate("user")
    .populate("comments.user")
    .sort({ createdAt: -1 });

  // 👈 moment passed here
  res.render("feed", { posts, user: req.session.user, moment });
});

// like
app.post("/like/:id", isLoggedIn, async(req,res)=>{
  const post = await Post.findById(req.params.id);
  if(!post.likes.includes(req.session.user._id)){
    post.likes.push(req.session.user._id);
    await post.save();
  }
  res.redirect("/feed");
});

// comment
app.post("/comment/:id", isLoggedIn, async(req,res)=>{
  const post = await Post.findById(req.params.id);
  post.comments.push({
    text:req.body.comment,
    user:req.session.user._id
  });
  await post.save();
  res.redirect("/feed");
});

// logout
app.get("/logout", (req, res) => {
  req.session.destroy((err) => {
    if (err) console.log(err);
    res.redirect("/register"); // ya /login
  });
});

app.listen(5500,()=>{
  console.log("Server running on port 5500");
});
